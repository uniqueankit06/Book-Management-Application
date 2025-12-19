const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const dotenv = require('dotenv');
const { connectDB, closeDB } = require('./db');
const { getAllBooks, getBookById, addBook, updateBook, deleteBook } = require('./books');

dotenv.config();

const app = express();
const server = http.createServer(app);

// Configure Socket.IO with CORS
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000", // React app URL
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: "http://localhost:3000",
  credentials: true
}));
app.use(express.json());



// Socket.IO connection handling
io.on('connection', async (socket) => {
  console.log(`Client connected: ${socket.id}`);
  
  try {
    const books = await getAllBooks();
    socket.emit('initialBooks', books);
  } catch (error) {
    console.error('Error fetching books for initial connection:', error);
    socket.emit('error', { message: 'Failed to fetch books' });
  }
  
  // Handle client disconnect
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
  
  // Handle custom events from client (optional)
  socket.on('requestBooks', async () => {
    try {
      const books = await getAllBooks();
      socket.emit('initialBooks', books);
    } catch (error) {
      console.error('Error fetching books:', error);
      socket.emit('error', { message: 'Failed to fetch books' });
    }
  });
});

// API Routes

// Get all books
app.get('/api/books', async (req, res) => {
  try {
    const books = await getAllBooks();
    res.json({
      success: true,
      data: books,
      count: books.length
    });
  } catch (error) {
    console.error('Error fetching books:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single book by ID
app.get('/api/books/:id', async (req, res) => {
  try {
    const book = await getBookById(req.params.id);
    
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }
    
    res.json({
      success: true,
      data: book
    });
  } catch (error) {
    console.error('Error fetching book:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add new book
app.post('/api/books', async (req, res) => {
  try {
    const { title, author, isbn, publishedYear, genre } = req.body;
    
    // Basic validation
    if (!title || !author) {
      return res.status(400).json({
        success: false,
        message: 'Title and author are required'
      });
    }
    
    const newBook = await addBook({ title, author, isbn, publishedYear, genre });
    
    // Emit real-time event to all connected clients
    io.emit('bookAdded', {
      book: newBook,
      message: `New book "${title}" has been added`,
      timestamp: new Date().toISOString()
    });
    
    console.log(`Book added: ${title} by ${author} - Broadcasting to ${io.engine.clientsCount} clients`);
    
    res.status(201).json({
      success: true,
      data: newBook,
      message: 'Book added successfully'
    });
    
  } catch (error) {
    console.error('Error adding book:', error);
    const statusCode = error.message === 'Book with this ISBN already exists' ? 400 : 500;
    const message = error.message || 'Internal server error';
    res.status(statusCode).json({
      success: false,
      message
    });
  }
});

// Update book
app.put('/api/books/:id', async (req, res) => {
  try {
    const { title, author, isbn, publishedYear, genre } = req.body;
    
    // Basic validation
    if (!title || !author) {
      return res.status(400).json({
        success: false,
        message: 'Title and author are required'
      });
    }
    
    const { updatedBook, oldBook } = await updateBook(req.params.id, { title, author, isbn, publishedYear, genre });
    
    // Emit real-time event to all connected clients
    io.emit('bookUpdated', {
      book: updatedBook,
      oldBook: oldBook,
      message: `Book "${title}" has been updated`,
      timestamp: new Date().toISOString()
    });
    
    console.log(`Book updated: ${title} by ${author} - Broadcasting to ${io.engine.clientsCount} clients`);
    
    res.json({
      success: true,
      data: updatedBook,
      message: 'Book updated successfully'
    });
    
  } catch (error) {
    console.error('Error updating book:', error);
    const statusCode = error.message === 'Book not found' ? 404 : error.message === 'Book with this ISBN already exists' ? 400 : 500;
    const message = error.message || 'Internal server error';
    res.status(statusCode).json({
      success: false,
      message
    });
  }
});

// Delete book
app.delete('/api/books/:id', async (req, res) => {
  try {
    const deletedBook = await deleteBook(req.params.id);
    
    // Emit real-time event to all connected clients
    io.emit('bookDeleted', {
      book: deletedBook,
      message: `Book "${deletedBook.title}" has been deleted`,
      timestamp: new Date().toISOString()
    });
    
    console.log(`Book deleted: ${deletedBook.title} - Broadcasting to ${io.engine.clientsCount} clients`);
    
    res.json({
      success: true,
      data: deletedBook,
      message: 'Book deleted successfully'
    });
    
  } catch (error) {
    console.error('Error deleting book:', error);
    const statusCode = error.message === 'Book not found' ? 404 : 500;
    const message = error.message || 'Internal server error';
    res.status(statusCode).json({
      success: false,
      message
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    connectedClients: io.engine.clientsCount
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/books-app';

const startServer = async () => {
  try {
    await connectDB(MONGODB_URI);
    
    server.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📚 Book Management API available at http://localhost:${PORT}/api`);
      console.log(`🔌 Socket.IO server ready for real-time connections`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await closeDB();
  server.close(() => {
    console.log('Process terminated');
  });
});