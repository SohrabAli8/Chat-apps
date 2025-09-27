import Message from "../model/Message.js";
import User from "../model/User.js";
import cloudinary from "../lib/cloudinary.js";
import { io, userSocketMap } from "../server.js";

// ✅ Get all messages between logged-in user and a specific user
export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const myId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    }).sort({ createdAt: 1 });

    res.json({ success: true, messages });
  } catch (error) {
    console.error("getMessages error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Get all users except the logged-in one (for sidebar)
export const getUserForSideBar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const users = await User.find({ _id: { $ne: loggedInUserId } }).select(
      "-password"
    );
    res.json({ success: true, users });
  } catch (error) {
    console.error("getUserForSideBar error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Mark a message as seen
export const markMessageAsSeen = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const message = await Message.findByIdAndUpdate(
      messageId,
      { seen: true },
      { new: true }
    );
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }
    res.json({ success: true, message });
  } catch (error) {
    console.error("markMessageAsSeen error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Send message (patched version you already have)
export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const receiverId = req.params.id;
    const senderId = req.user._id;

    let imageUrl = null;
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    const newMessageDoc = await Message.create({
      senderId,
      receiverId,
      text,
      image: imageUrl,
    });

    const newMessage = {
      _id: newMessageDoc._id,
      text: newMessageDoc.text,
      image: newMessageDoc.image || null,
      senderId: newMessageDoc.senderId.toString(),
      receiverId: newMessageDoc.receiverId.toString(),
      seen: !!newMessageDoc.seen,
      createdAt: newMessageDoc.createdAt,
      updatedAt: newMessageDoc.updatedAt,
    };

    // Emit to receiver if online
    const key = receiverId.toString();
    const receiverSocketId = userSocketMap.get(key);
    if (receiverSocketId && io) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    res.json({ success: true, newMessage });
  } catch (error) {
    console.error("sendMessage error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};
