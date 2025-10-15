const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000", // React app
    methods: ["GET", "POST"],
  },
});

// In-memory storage
let users = []; // { username, room, socketId }
let messages = []; // { username, room, message, timestamp, isAdmin }

const addUser = ({ username, room, socketId }) => {
  const exists = users.find(u => u.username === username && u.room === room);
  if (!exists) users.push({ username, room, socketId });
};




const removeUser = (socketId) => {
  const index = users.findIndex(user => user.socketId === socketId);
  if (index !== -1) return users.splice(index, 1)[0];
};

const getUsersInRoom = (room) => {
  const usersInRoom = users.filter(u => u.room === room);
  const unique = Array.from(new Map(usersInRoom.map(u => [u.username, u])).values());
  return unique;
};

io.on("connection", (socket) => {
  console.log("New connection:", socket.id);

socket.on("joinRoom", ({ username, room }) => {
  const exists = users.find(u => u.username === username && u.room === room);
  if (!exists) {
    addUser({ username, room, socketId: socket.id });
    socket.join(room);
    socket.emit("message", { username: "Admin", message: `Welcome ${username}`, timestamp: new Date(), isAdmin: true });
    socket.to(room).emit("message", { username: "Admin", message: `${username} has joined the room`, timestamp: new Date(), isAdmin: true });
  } else {
    // just join socket to room without sending duplicate welcome
    socket.join(room);
  }

  io.to(room).emit("roomUsers", getUsersInRoom(room));
});


  // Listen for chat messages
  socket.on("chatMessage", ({ username, room, message }) => {
    const msg = { username, room, message, timestamp: new Date(), isAdmin: false };
    messages.push(msg);
    io.to(room).emit("message", msg);
  });

  // Admin broadcast (optional)
  socket.on("adminBroadcast", (message) => {
    const msg = { username: "Admin", message, timestamp: new Date(), isAdmin: true };
    messages.push(msg);
    io.emit("message", msg);
  });

  // Handle disconnect
  socket.on("disconnect", () => {
    const user = removeUser(socket.id);
    if (user) {
      io.to(user.room).emit("message", { username: "Admin", message: `${user.username} left the room`, timestamp: new Date(), isAdmin: true });
      io.to(user.room).emit("roomUsers", getUsersInRoom(user.room));
    }
  });
});

server.listen(5000, () => console.log("Server running on port 5000"));
