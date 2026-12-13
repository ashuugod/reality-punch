import {io} from 'socket.io-client';
const rid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
export const pid = sessionStorage.rp_pid || (sessionStorage.rp_pid = rid());
export const socket = io(import.meta.env.VITE_SERVER_URL || 'http://localhost:3001', {auth:{pid}, transports:['websocket']});
