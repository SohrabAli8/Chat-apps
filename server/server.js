import express from "express"
import "dotenv/config"
import cors from "cors"
import http from "http"
import { connectDB } from "./lib/db.js"
import userRouter from "./routes/userRoutes.js"
import messageRouter from "./routes/messageRoutes.js"
import { Server } from "socket.io"
import jwt from "jsonwebtoken"

const app = express()
const server = http.createServer(app)

// ✅ Single map for userId → socketId
export const userSocketMap = new Map()
export let io = null

const initSocketIO = () => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true,
    },
  })

  io.on("connection", (socket) => {
    console.log("⚡ New socket connected:", socket.id)

    const token = socket.handshake?.auth?.token
    if (!token) {
      console.log("❌ No token in socket handshake")
      return
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      const userId = decoded.userId

      console.log(`👤 User connected: ${userId}`)
      userSocketMap.set(userId, socket.id)

      io.emit("getOnlineUser", Array.from(userSocketMap.keys()))

      socket.on("disconnect", () => {
        console.log(`👋 User disconnected: ${userId}`)
        userSocketMap.delete(userId)
        io.emit("getOnlineUser", Array.from(userSocketMap.keys()))
      })

      socket.on("sendMessage", ({ receiverId, message }) => {
        const receiverSocketId = userSocketMap.get(receiverId)
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("newMessage", { message, senderId: userId })
        }
      })
    } catch (err) {
      console.error("❌ JWT verification failed:", err.message)
    }
  })
}

initSocketIO()

app.use(express.json({ limit: "4mb" }))
app.use(cors())

app.use("/api/status", (req, res) => res.send("Server is live"))
app.use("/api/auth", userRouter)
app.use("/api/messages", messageRouter)

await connectDB()

const PORT = process.env.PORT || 5000
server.listen(PORT, () => console.log("🚀 Server running on PORT: " + PORT))
