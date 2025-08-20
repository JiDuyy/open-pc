const http = require('http');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;

const httpServer = http.createServer();
const io = new Server(httpServer, {
    cors: { origin: '*' },
    // Match Arduino client expectations
    path: '/socket.io/',
    // Allow polling and websocket; some Arduino libs start with polling for EIO3
    transports: ['polling', 'websocket'],
    // Allow older Engine.IO v3 so common ESP32 Socket.IO client libs can connect
    allowEIO3: true,
    // Be generous with timeouts for embedded clients
    pingTimeout: 30000,
    pingInterval: 25000,
});

io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('register', (payload) => {
        try {
            const data = typeof payload === 'string' ? JSON.parse(payload) : (payload || {});
            if (data.device === 'esp32') {
                socket.join('esp32');
                socket.data.role = 'esp32';
                console.log(`ESP32 registered: ${socket.id}`);
                socket.emit('server:ack', { ok: true, role: 'esp32' });
                io.emit('device:status', { device: 'esp32', online: true });
            }
        } catch (err) {
            console.warn('register payload parse error:', err.message);
        }
    });

    // From mobile (React Native): socket.emit('servo:set', { state: 'on'|'off' } | { angle: number }, ack?)
    socket.on('servo:set', (payload, ack) => {
        let angle;
        try {
            const data = typeof payload === 'string' ? JSON.parse(payload) : (payload || {});
            if (typeof data.angle === 'number' && Number.isFinite(data.angle)) {
                angle = data.angle;
            } else if (typeof data.state === 'string') {
                angle = data.state.toLowerCase() === 'on' ? 90 : 0;
            }
        } catch (_err) {
            // ignore, will handle below
        }

        if (typeof angle !== 'number') {
            if (typeof ack === 'function') ack({ ok: false, error: 'Invalid payload. Use {state:"on"|"off"} or {angle:number}.' });
            return;
        }

        angle = Math.max(0, Math.min(180, Math.round(angle)));

        // Send only to ESP32 clients
        io.to('esp32').emit('servo:angle', { angle });
        console.log(`Forwarded servo angle -> ${angle}° to ESP32`);

        if (typeof ack === 'function') ack({ ok: true, angle });
    });

    socket.on('disconnect', () => {
        if (socket.data.role === 'esp32') {
            io.emit('device:status', { device: 'esp32', online: false });
            console.log(`ESP32 disconnected: ${socket.id}`);
        } else {
            console.log('Client disconnected:', socket.id);
        }
    });

    socket.on('error', (err) => {
        try {
            console.warn('Socket error:', err && (err.message || err));
        } catch (_e) {
            console.warn('Socket error (unknown)');
        }
    });
});

httpServer.listen(PORT, () => {
    console.log(`Socket.IO server listening on port ${PORT}`);
});