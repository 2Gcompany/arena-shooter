import { Peer } from 'peerjs';
import type { DataConnection } from 'peerjs';
import { createInitialGameState, createPlayer } from './state';
import { MAX_PLAYERS, PLAYER_SPAWN_POINTS } from './types';
import type {
  GameState,
  JoinRejectionReason,
  NetworkMessage,
  Player,
  PlayerInput,
  Position,
} from './types';

type ConnectionStatus = 'IDLE' | 'CONNECTING' | 'CONNECTED';

interface Snapshot {
  time: number;
  positions: Map<string, Position>;
}

const PEER_ID_PREFIX = 'arena-shooter-room-';
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;
const ROOM_CODE_PATTERN = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);
const MILLISECONDS_PER_SECOND = 1000;
const TICKS_PER_SECOND = 30;
const TICK_INTERVAL_MS = MILLISECONDS_PER_SECOND / TICKS_PER_SECOND;
const CONNECTION_TIMEOUT_MS = 10000;
const REJECTION_CLOSE_DELAY_MS = 500;
const RECONNECT_DELAY_MS = 3000;
const SNAPSHOT_INTERPOLATION_DELAY_MS = 100;
const SNAPSHOT_HISTORY_MS = 1000;
const PLAYER_NAME_MAX_LENGTH = 16;
const FALLBACK_PLAYER_NAME = 'Giocatore';
const PLAYER_COLORS: readonly string[] = ['#ff5252', '#448aff', '#69f0ae', '#ffd740', '#e040fb', '#ff9100'];
const BOOLEAN_INPUT_FIELDS: readonly string[] = ['up', 'down', 'left', 'right', 'isShooting'];
const GAME_PHASES: readonly string[] = ['LOBBY', 'PLAYING'];
const REJECTION_REASONS: readonly string[] = ['ROOM_FULL', 'GAME_ALREADY_STARTED'];
const TOLERATED_ERRORS_WHEN_CONNECTED: readonly string[] = [
  'network',
  'server-error',
  'socket-error',
  'socket-closed',
  'unavailable-id',
  'webrtc',
];

const REJECTION_TEXT: Record<JoinRejectionReason, string> = {
  ROOM_FULL: 'La stanza è piena.',
  GAME_ALREADY_STARTED: 'La partita è già iniziata.',
};
const STATUS_CREATING_ROOM = 'Creazione della stanza in corso...';
const STATUS_JOINING_ROOM = 'Connessione alla stanza in corso...';
const STATUS_ROOM_CREATED = 'Stanza creata. Condividi il codice con gli altri giocatori.';
const STATUS_JOINED_ROOM = 'Connesso. Attendi che la partita inizi.';
const STATUS_INVALID_CODE = 'Codice stanza non valido.';
const STATUS_ROOM_NOT_FOUND = 'Stanza non trovata.';
const STATUS_TIMEOUT = 'Connessione scaduta. La rete potrebbe bloccare WebRTC.';
const STATUS_CONNECTION_ERROR = 'Errore di connessione. Riprova.';
const STATUS_HOST_LEFT = 'Host disconnesso. La stanza è chiusa.';
const STATUS_CODE_COPIED = 'Codice copiato.';
const STATUS_COPY_FAILED = 'Copia non riuscita. Seleziona il codice a mano.';

const lobbyPanel = requireElement('lobbyPanel', HTMLElement);
const playerNameInput = requireElement('playerNameInput', HTMLInputElement);
const createRoomButton = requireElement('createRoomButton', HTMLButtonElement);
const roomCodeBox = requireElement('roomCodeBox', HTMLElement);
const roomCodeText = requireElement('roomCodeText', HTMLElement);
const copyRoomCodeButton = requireElement('copyRoomCodeButton', HTMLButtonElement);
const roomCodeInput = requireElement('roomCodeInput', HTMLInputElement);
const joinRoomButton = requireElement('joinRoomButton', HTMLButtonElement);
const playerList = requireElement('playerList', HTMLUListElement);
const startGameButton = requireElement('startGameButton', HTMLButtonElement);
const statusLine = requireElement('statusLine', HTMLElement);
const canvasElement = requireElement('gameCanvas', HTMLCanvasElement);

let gameState: GameState = createInitialGameState();
let onMatchStart: (() => void) | null = null;
let peer: Peer | null = null;
let connectionStatus: ConnectionStatus = 'IDLE';
let isHostSession = false;
let localPlayerId: string | null = null;
let roomCode = '';
let hostConnection: DataConnection | null = null;
let latestInput: PlayerInput | null = null;
let lastSentButtons = '';
let broadcastIntervalId: number | null = null;
let inputIntervalId: number | null = null;
let connectionTimeoutId: number | null = null;
const hostConnections = new Map<string, DataConnection>();
const snapshots: Snapshot[] = [];

export function initNetwork(initialGameState: GameState, onGameStart: () => void): void {
  gameState = initialGameState;
  onMatchStart = onGameStart;
  playerNameInput.maxLength = PLAYER_NAME_MAX_LENGTH;
  createRoomButton.addEventListener('click', handleCreateRoom);
  joinRoomButton.addEventListener('click', handleJoinRoom);
  startGameButton.addEventListener('click', startMatch);
  copyRoomCodeButton.addEventListener('click', copyRoomCode);
  window.addEventListener('pagehide', destroyPeerOnPageHide);
  refreshLobbyControls();
}

export function sendPlayerInput(input: PlayerInput): void {
  if (isHostSession && localPlayerId !== null) {
    applyPlayerInput(localPlayerId, input);
    return;
  }
  applyInterpolatedPositions();
  const sentInput = copyInput(input);
  latestInput = sentInput;
  sendInputOnButtonChange(sentInput);
}

export function broadcastState(): void {
  if (!isHost()) return;
  sendToPlayers({ type: 'STATE_SYNC', state: gameState });
}

export function isHost(): boolean {
  return isHostSession && connectionStatus === 'CONNECTED';
}

export function getLocalPlayerId(): string | null {
  return localPlayerId;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPlayerInput(value: unknown): value is PlayerInput {
  if (!isRecord(value)) return false;
  const hasBooleanFields = BOOLEAN_INPUT_FIELDS.every((field) => typeof value[field] === 'boolean');
  return hasBooleanFields && typeof value.aimAngle === 'number' && Number.isFinite(value.aimAngle);
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const hasValidPhase = typeof value.phase === 'string' && GAME_PHASES.includes(value.phase);
  const hasValidCollections =
    isRecord(value.players) &&
    Array.isArray(value.obstacles) &&
    Array.isArray(value.bullets) &&
    Array.isArray(value.powerUps);
  return hasValidPhase && hasValidCollections;
}

function isJoinRejectionReason(value: unknown): value is JoinRejectionReason {
  return typeof value === 'string' && REJECTION_REASONS.includes(value);
}

function isNetworkMessage(value: unknown): value is NetworkMessage {
  if (!isRecord(value)) return false;
  if (value.type === 'PLAYER_JOINED') return typeof value.playerName === 'string';
  if (value.type === 'PLAYER_INPUT') return isPlayerInput(value.input);
  if (value.type === 'STATE_SYNC' || value.type === 'GAME_START') return isGameState(value.state);
  if (value.type === 'JOIN_REJECTED') return isJoinRejectionReason(value.reason);
  return false;
}

function copyInput(input: PlayerInput): PlayerInput {
  return {
    up: input.up,
    down: input.down,
    left: input.left,
    right: input.right,
    isShooting: input.isShooting,
    aimAngle: input.aimAngle,
  };
}

function buttonsKey(input: PlayerInput): string {
  return `${input.up}${input.down}${input.left}${input.right}${input.isShooting}`;
}

function getPlayer(playerId: string): Player | null {
  return Object.hasOwn(gameState.players, playerId) ? gameState.players[playerId] : null;
}

function sendMessage(connection: DataConnection, message: NetworkMessage): void {
  if (connection.open) connection.send(message);
}

function generateRoomCode(): string {
  const randomValues = crypto.getRandomValues(new Uint32Array(ROOM_CODE_LENGTH));
  return Array.from(randomValues, (value) => ROOM_CODE_ALPHABET[value % ROOM_CODE_ALPHABET.length]).join('');
}

function normalizeRoomCode(typedCode: string): string {
  return typedCode.trim().toUpperCase();
}

function startConnectionTimeout(): void {
  clearConnectionTimeout();
  connectionTimeoutId = window.setTimeout(handleConnectionTimeout, CONNECTION_TIMEOUT_MS);
}

function clearConnectionTimeout(): void {
  if (connectionTimeoutId === null) return;
  window.clearTimeout(connectionTimeoutId);
  connectionTimeoutId = null;
}

function handleConnectionTimeout(): void {
  connectionTimeoutId = null;
  leaveSession(STATUS_TIMEOUT);
}

function clearSessionTimers(): void {
  clearConnectionTimeout();
  if (broadcastIntervalId !== null) window.clearInterval(broadcastIntervalId);
  if (inputIntervalId !== null) window.clearInterval(inputIntervalId);
  broadcastIntervalId = null;
  inputIntervalId = null;
}

function resetSessionVariables(): void {
  hostConnections.clear();
  hostConnection = null;
  latestInput = null;
  lastSentButtons = '';
  snapshots.length = 0;
  localPlayerId = null;
  isHostSession = false;
  roomCode = '';
  connectionStatus = 'IDLE';
}

function leaveSession(message: string): void {
  const leavingPeer = peer;
  peer = null;
  clearSessionTimers();
  resetSessionVariables();
  leavingPeer?.destroy();
  Object.assign(gameState, createInitialGameState());
  showLobbyView(message);
}

function destroyPeerOnPageHide(): void {
  peer?.destroy();
}

function handlePeerError(errorPeer: Peer, error: { type: string }): void {
  if (errorPeer !== peer) return;
  if (error.type === 'unavailable-id' && isHostSession && connectionStatus === 'CONNECTING') {
    retryHostPeer(errorPeer);
    return;
  }
  if (error.type === 'peer-unavailable') {
    leaveSession(STATUS_ROOM_NOT_FOUND);
    return;
  }
  if (connectionStatus === 'CONNECTED' && TOLERATED_ERRORS_WHEN_CONNECTED.includes(error.type)) return;
  leaveSession(STATUS_CONNECTION_ERROR);
}

function handlePeerDisconnected(disconnectedPeer: Peer): void {
  if (disconnectedPeer !== peer || !isHostSession) return;
  window.setTimeout(() => reconnectPeer(disconnectedPeer), RECONNECT_DELAY_MS);
}

function reconnectPeer(disconnectedPeer: Peer): void {
  if (disconnectedPeer !== peer || disconnectedPeer.destroyed || !disconnectedPeer.disconnected) return;
  disconnectedPeer.reconnect();
}

function handleCreateRoom(): void {
  if (connectionStatus !== 'IDLE') return;
  isHostSession = true;
  setConnectionStatus('CONNECTING');
  setStatus(STATUS_CREATING_ROOM);
  startConnectionTimeout();
  openHostPeer(generateRoomCode());
}

function openHostPeer(code: string): void {
  const hostPeer = new Peer(PEER_ID_PREFIX + code);
  peer = hostPeer;
  hostPeer.on('open', () => handleHostPeerOpen(hostPeer, code));
  hostPeer.on('connection', (connection) => handleIncomingConnection(hostPeer, connection));
  hostPeer.on('error', (error) => handlePeerError(hostPeer, error));
  hostPeer.on('disconnected', () => handlePeerDisconnected(hostPeer));
}

function retryHostPeer(failedPeer: Peer): void {
  failedPeer.destroy();
  openHostPeer(generateRoomCode());
}

function handleHostPeerOpen(hostPeer: Peer, code: string): void {
  if (hostPeer !== peer) return;
  clearConnectionTimeout();
  localPlayerId = hostPeer.id;
  roomCode = code;
  registerPlayer(hostPeer.id, playerNameInput.value);
  setConnectionStatus('CONNECTED');
  showRoomCode(code);
  renderPlayerList();
  setStatus(STATUS_ROOM_CREATED);
}

function handleIncomingConnection(hostPeer: Peer, connection: DataConnection): void {
  if (hostPeer !== peer) return;
  if (hostConnections.has(connection.peer)) {
    connection.close();
    return;
  }
  hostConnections.set(connection.peer, connection);
  connection.on('data', (data) => handleHostData(hostPeer, connection, data));
  connection.on('close', () => handleHostConnectionClose(hostPeer, connection));
  connection.on('error', () => handleHostConnectionClose(hostPeer, connection));
}

function handleHostData(hostPeer: Peer, connection: DataConnection, data: unknown): void {
  if (hostPeer !== peer || !isNetworkMessage(data)) return;
  if (data.type === 'PLAYER_JOINED') handlePlayerJoined(connection, data.playerName);
  if (data.type === 'PLAYER_INPUT') applyPlayerInput(connection.peer, data.input);
}

function handlePlayerJoined(connection: DataConnection, playerName: string): void {
  if (getPlayer(connection.peer)) return;
  const rejection = findRejectionReason();
  if (rejection) {
    rejectConnection(connection, rejection);
    return;
  }
  registerPlayer(connection.peer, playerName);
  broadcastState();
  renderPlayerList();
}

function findRejectionReason(): JoinRejectionReason | null {
  if (gameState.phase === 'PLAYING') return 'GAME_ALREADY_STARTED';
  if (Object.keys(gameState.players).length >= MAX_PLAYERS) return 'ROOM_FULL';
  return null;
}

function rejectConnection(connection: DataConnection, reason: JoinRejectionReason): void {
  sendMessage(connection, { type: 'JOIN_REJECTED', reason });
  forgetConnection(connection);
  window.setTimeout(() => connection.close(), REJECTION_CLOSE_DELAY_MS);
}

function forgetConnection(connection: DataConnection): boolean {
  if (hostConnections.get(connection.peer) !== connection) return false;
  return hostConnections.delete(connection.peer);
}

function handleHostConnectionClose(hostPeer: Peer, connection: DataConnection): void {
  if (hostPeer !== peer || !forgetConnection(connection)) return;
  if (!getPlayer(connection.peer)) return;
  delete gameState.players[connection.peer];
  broadcastState();
  renderPlayerList();
}

function registerPlayer(playerId: string, typedName: string): void {
  const name = sanitizePlayerName(typedName);
  gameState.players[playerId] = createPlayer(playerId, name, findFreeColor(), findFreeSpawnPoint());
}

function sanitizePlayerName(typedName: string): string {
  const name = typedName.trim().slice(0, PLAYER_NAME_MAX_LENGTH);
  if (name !== '') return name;
  return `${FALLBACK_PLAYER_NAME} ${Object.keys(gameState.players).length + 1}`;
}

function findFreeColor(): string {
  const usedColors = Object.values(gameState.players).map((player) => player.color);
  return PLAYER_COLORS.find((color) => !usedColors.includes(color)) ?? PLAYER_COLORS[0];
}

function isSpawnPointFree(point: Position): boolean {
  return !Object.values(gameState.players).some((player) => player.x === point.x && player.y === point.y);
}

function findFreeSpawnPoint(): Position {
  return PLAYER_SPAWN_POINTS.find(isSpawnPointFree) ?? PLAYER_SPAWN_POINTS[0];
}

function applyPlayerInput(playerId: string, input: PlayerInput): void {
  const player = getPlayer(playerId);
  if (player) player.input = copyInput(input);
}

function sendToPlayers(message: NetworkMessage): void {
  for (const connection of hostConnections.values()) {
    if (getPlayer(connection.peer)) sendMessage(connection, message);
  }
}

function startMatch(): void {
  if (!isHost() || gameState.phase !== 'LOBBY') return;
  gameState.phase = 'PLAYING';
  onMatchStart?.();
  sendToPlayers({ type: 'GAME_START', state: gameState });
  broadcastIntervalId = window.setInterval(broadcastState, TICK_INTERVAL_MS);
  showMatchView();
}

function handleJoinRoom(): void {
  if (connectionStatus !== 'IDLE') return;
  const code = normalizeRoomCode(roomCodeInput.value);
  if (!ROOM_CODE_PATTERN.test(code)) {
    setStatus(STATUS_INVALID_CODE);
    return;
  }
  setConnectionStatus('CONNECTING');
  setStatus(STATUS_JOINING_ROOM);
  startConnectionTimeout();
  openClientPeer(code);
}

function openClientPeer(code: string): void {
  const clientPeer = new Peer();
  peer = clientPeer;
  clientPeer.on('open', (id) => handleClientPeerOpen(clientPeer, id, code));
  clientPeer.on('error', (error) => handlePeerError(clientPeer, error));
}

function handleClientPeerOpen(clientPeer: Peer, id: string, code: string): void {
  if (clientPeer !== peer) return;
  localPlayerId = id;
  roomCode = code;
  const connection = clientPeer.connect(PEER_ID_PREFIX + code, { reliable: true });
  hostConnection = connection;
  connection.on('open', () => handleClientConnectionOpen(clientPeer, connection));
  connection.on('data', (data) => handleClientData(clientPeer, data));
  connection.on('close', () => handleClientConnectionClosed(clientPeer, STATUS_HOST_LEFT));
  connection.on('error', () => handleClientConnectionClosed(clientPeer, STATUS_CONNECTION_ERROR));
}

function handleClientConnectionOpen(clientPeer: Peer, connection: DataConnection): void {
  if (clientPeer !== peer) return;
  clearConnectionTimeout();
  setConnectionStatus('CONNECTED');
  setStatus(STATUS_JOINED_ROOM);
  sendMessage(connection, { type: 'PLAYER_JOINED', playerName: playerNameInput.value });
}

function handleClientData(clientPeer: Peer, data: unknown): void {
  if (clientPeer !== peer || !isNetworkMessage(data)) return;
  if (data.type === 'STATE_SYNC' || data.type === 'GAME_START') applyHostState(data.state);
  if (data.type === 'JOIN_REJECTED') leaveSession(REJECTION_TEXT[data.reason]);
}

function handleClientConnectionClosed(clientPeer: Peer, message: string): void {
  if (clientPeer !== peer) return;
  leaveSession(message);
}

function applyHostState(state: GameState): void {
  Object.assign(gameState, state);
  recordSnapshot(state);
  if (gameState.phase === 'PLAYING') {
    startInputInterval();
    showMatchView();
    return;
  }
  renderPlayerList();
}

function recordSnapshot(state: GameState): void {
  const now = performance.now();
  snapshots.push({ time: now, positions: collectPositions(state) });
  trimSnapshots(now);
}

function collectPositions(state: GameState): Map<string, Position> {
  const positions = new Map<string, Position>();
  for (const player of Object.values(state.players)) {
    positions.set(player.id, { x: player.x, y: player.y });
  }
  return positions;
}

function trimSnapshots(now: number): void {
  const cutoff = now - SNAPSHOT_HISTORY_MS;
  while (snapshots.length > 2 && snapshots[0].time < cutoff) snapshots.shift();
}

function applyInterpolatedPositions(): void {
  const positions = getInterpolatedPositions();
  if (positions === null) return;
  for (const [id, position] of positions) {
    if (id !== localPlayerId) moveRemotePlayer(id, position);
  }
}

function getInterpolatedPositions(): Map<string, Position> | null {
  if (snapshots.length === 0) return null;
  const renderTime = performance.now() - SNAPSHOT_INTERPOLATION_DELAY_MS;
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  if (renderTime <= first.time) return first.positions;
  if (renderTime >= last.time) return last.positions;
  const index = findSnapshotIndex(renderTime);
  return interpolateSnapshots(snapshots[index], snapshots[index + 1], renderTime);
}

function findSnapshotIndex(renderTime: number): number {
  let index = snapshots.length - 2;
  while (index > 0 && snapshots[index].time > renderTime) index -= 1;
  return index;
}

function interpolateSnapshots(from: Snapshot, to: Snapshot, renderTime: number): Map<string, Position> {
  const span = to.time - from.time;
  const progress = span > 0 ? (renderTime - from.time) / span : 1;
  const positions = new Map<string, Position>();
  for (const [id, fromPosition] of from.positions) {
    const toPosition = to.positions.get(id);
    positions.set(id, toPosition ? lerpPosition(fromPosition, toPosition, progress) : fromPosition);
  }
  return positions;
}

function lerpPosition(from: Position, to: Position, progress: number): Position {
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
  };
}

function moveRemotePlayer(playerId: string, position: Position): void {
  const player = getPlayer(playerId);
  if (!player) return;
  player.x = position.x;
  player.y = position.y;
}

function startInputInterval(): void {
  if (inputIntervalId !== null) return;
  inputIntervalId = window.setInterval(sendLatestInput, TICK_INTERVAL_MS);
}

function sendInputOnButtonChange(input: PlayerInput): void {
  const buttons = buttonsKey(input);
  if (buttons === lastSentButtons) return;
  lastSentButtons = buttons;
  sendLatestInput();
}

function sendLatestInput(): void {
  if (hostConnection === null || latestInput === null) return;
  sendMessage(hostConnection, { type: 'PLAYER_INPUT', input: latestInput });
}

function requireElement<T extends HTMLElement>(id: string, elementType: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof elementType)) throw new Error(`Element #${id} not found`);
  return element;
}

function setStatus(message: string): void {
  statusLine.textContent = message;
}

function setConnectionStatus(status: ConnectionStatus): void {
  connectionStatus = status;
  refreshLobbyControls();
}

function refreshLobbyControls(): void {
  const isIdle = connectionStatus === 'IDLE';
  createRoomButton.disabled = !isIdle;
  joinRoomButton.disabled = !isIdle;
  playerNameInput.disabled = !isIdle;
  roomCodeInput.disabled = !isIdle;
  startGameButton.hidden = !isHost() || gameState.phase !== 'LOBBY';
}

function showRoomCode(code: string): void {
  roomCodeText.textContent = code;
  roomCodeBox.hidden = false;
}

function showMatchView(): void {
  lobbyPanel.hidden = true;
  canvasElement.hidden = false;
}

function showLobbyView(message: string): void {
  canvasElement.hidden = true;
  lobbyPanel.hidden = false;
  roomCodeBox.hidden = true;
  roomCodeText.textContent = '';
  renderPlayerList();
  refreshLobbyControls();
  setStatus(message);
}

function renderPlayerList(): void {
  playerList.replaceChildren(...Object.values(gameState.players).map(createPlayerListItem));
}

function createPlayerListItem(player: Player): HTMLLIElement {
  const item = document.createElement('li');
  const swatch = document.createElement('span');
  const name = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.setProperty('--swatch-color', player.color);
  name.textContent = player.name;
  item.append(swatch, name);
  return item;
}

async function copyRoomCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(roomCode);
    setStatus(STATUS_CODE_COPIED);
  } catch {
    setStatus(STATUS_COPY_FAILED);
  }
}
