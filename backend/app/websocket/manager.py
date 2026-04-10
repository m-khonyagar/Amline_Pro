"""
WebSocket Connection Manager
مدیریت اتصالات real-time برای اسناد و چت
"""
import asyncio
import json
import logging
from typing import Dict, Set, Optional
from fastapi import WebSocket, WebSocketDisconnect

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        # doc_id/room_id → set of websockets
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # user_id → websocket (آخرین اتصال)
        self.user_connections: Dict[str, WebSocket] = {}
        # websocket → user_id (برای cleanup)
        self._ws_to_user: Dict[int, str] = {}

    async def connect(self, websocket: WebSocket, user_id: str, room_id: str):
        await websocket.accept()
        if room_id not in self.active_connections:
            self.active_connections[room_id] = set()
        self.active_connections[room_id].add(websocket)
        self.user_connections[user_id] = websocket
        self._ws_to_user[id(websocket)] = user_id
        logger.info(f"WS connected: user={user_id} room={room_id} total={len(self.active_connections[room_id])}")

    def disconnect(self, websocket: WebSocket, user_id: str, room_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].discard(websocket)
            if not self.active_connections[room_id]:
                del self.active_connections[room_id]
        self.user_connections.pop(user_id, None)
        self._ws_to_user.pop(id(websocket), None)
        logger.info(f"WS disconnected: user={user_id} room={room_id}")

    async def broadcast_to_room(self, room_id: str, message: dict, exclude: Optional[WebSocket] = None):
        """ارسال پیام به همه اتصالات یک room"""
        dead: list[WebSocket] = []
        for ws in list(self.active_connections.get(room_id, set())):
            if ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)

        # cleanup اتصالات مرده
        for ws in dead:
            uid = self._ws_to_user.get(id(ws), "unknown")
            self.disconnect(ws, uid, room_id)

    async def send_to_user(self, user_id: str, message: dict):
        """ارسال پیام مستقیم به یک کاربر"""
        ws = self.user_connections.get(user_id)
        if ws:
            try:
                await ws.send_json(message)
            except Exception:
                self.user_connections.pop(user_id, None)

    def get_room_users(self, room_id: str) -> list[str]:
        """لیست user_id های متصل به یک room"""
        ws_set = self.active_connections.get(room_id, set())
        return [self._ws_to_user[id(ws)] for ws in ws_set if id(ws) in self._ws_to_user]

    def is_user_online(self, user_id: str) -> bool:
        return user_id in self.user_connections

    @property
    def total_connections(self) -> int:
        return sum(len(v) for v in self.active_connections.values())


# singleton
manager = ConnectionManager()
