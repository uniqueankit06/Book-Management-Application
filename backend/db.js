const { MongoClient, ObjectId } = require('mongodb');

let client;
let database;

const connectDB = async (mongoUri) => {
  try {
    client = new MongoClient(mongoUri);
    await client.connect();
    database = client.db('books-app');
    
    await database.collection('books').createIndex({ isbn: 1 }, { unique: true, sparse: true });
    
    console.log('✅ Connected to MongoDB');
    return database;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    throw error;
  }
};

const getDB = () => {
  if (!database) {
    throw new Error('Database not initialized. Call connectDB first.');
  }
  return database;
};

const closeDB = async () => {
  if (client) {
    await client.close();
    console.log('Disconnected from MongoDB');
  }
};

module.exports = {
  connectDB,
  getDB,
  closeDB,
  ObjectId
};
