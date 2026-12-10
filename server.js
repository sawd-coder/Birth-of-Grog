const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const players = {};
const worldSize = 100;
const crystals = [
  { id: 0, x: 8, z: 8 },
  { id: 1, x: -12, z: 5 },
  { id: 2, x: 15, z: -14 },
  { id: 3, x: -20, z: -12 },
  { id: 4, x: 2, z: -25 },
  { id: 5, x: 28, z: 12 },
  { id: 6, x: -30, z: 20 },
  { id: 7, x: 35, z: -28 }
];

const collected = new Set();

io.on("connection", (socket) => {
  const player = {
    id: socket.id,
    name: "Grog",
    x: Math.random() * 8 - 4,
    z: Math.random() * 8 - 4,
    rotation: 0,
    color: Math.floor(Math.random() * 0xffffff)
  };

  players[socket.id] = player;

  socket.emit("worldState", {
    players,
    crystals,
    collected: [...collected]
  });

  socket.broadcast.emit("playerJoined", player);

  socket.on("setName", (name) => {
    if (typeof name !== "string") return;
    players[socket.id].name =
      name.trim().slice(0, 16) || "Grog";
    io.emit("playerUpdated", players[socket.id]);
  });

  socket.on("move", (data) => {
    if (!players[socket.id] || !data) return;
    if (!Number.isFinite(data.x) ||
        !Number.isFinite(data.z) ||
        !Number.isFinite(data.rotation)) return;

    const p = players[socket.id];

    p.x = Math.max(-worldSize, Math.min(worldSize, data.x));
    p.z = Math.max(-worldSize, Math.min(worldSize, data.z));
    p.rotation = data.rotation;

    socket.broadcast.emit("playerMoved", p);

    // Collect crystals on the server.
    for (const crystal of crystals) {
      const dx = p.x - crystal.x;
      const dz = p.z - crystal.z;

      if (dx * dx + dz * dz < 2.5 * 2.5 &&
          !collected.has(crystal.id)) {
        collected.add(crystal.id);
        io.emit("crystalCollected", crystal.id);
      }
    }
  });

  socket.on("disconnect", () => {
    delete players[socket.id];
    io.emit("playerLeft", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Birth of Grog running on port ${PORT}`);
});
