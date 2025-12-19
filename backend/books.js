const { getDB, ObjectId } = require('./db');
const { v4: uuidv4 } = require('uuid');

const getAllBooks = async () => {
  try {
    const db = getDB();
    const books = await db.collection('books').find({}).toArray();
    return books;
  } catch (error) {
    console.error('Error fetching books:', error);
    throw error;
  }
};

const getBookById = async (id) => {
  try {
    const db = getDB();

    // Support both MongoDB ObjectId (_id) and legacy UUID `id` field
    let query;
    try {
      // If id is a valid ObjectId, search by _id
      if (ObjectId && ObjectId.isValid(id)) {
        query = { _id: new ObjectId(id) };
      } else {
        query = { id };
      }
    } catch (e) {
      query = { id };
    }

    const book = await db.collection('books').findOne(query);
    return book;
  } catch (error) {
    console.error('Error fetching book:', error);
    throw error;
  }
};

const addBook = async (bookData) => {
  try {
    const db = getDB();
    const { title, author, isbn, publishedYear, genre } = bookData;

    if (isbn) {
      const existingBook = await db.collection('books').findOne({ isbn });
      if (existingBook) {
        throw new Error('Book with this ISBN already exists');
      }
    }

    const newBook = {
      id: uuidv4(),
      title,
      author,
      isbn: isbn || '',
      publishedYear: publishedYear || null,
      genre: genre || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const result = await db.collection('books').insertOne(newBook);
    return newBook;
  } catch (error) {
    console.error('Error adding book:', error);
    throw error;
  }
};

const updateBook = async (id, bookData) => {
  try {
    const db = getDB();
    const { title, author, isbn, publishedYear, genre } = bookData;

    // Find existing book by _id (ObjectId) or legacy id
    let findQuery;
    if (ObjectId && ObjectId.isValid(id)) {
      findQuery = { _id: new ObjectId(id) };
    } else {
      findQuery = { id };
    }

    const oldBook = await db.collection('books').findOne(findQuery);
    if (!oldBook) {
      throw new Error('Book not found');
    }

    if (isbn && oldBook.isbn !== isbn) {
      const existingBook = await db.collection('books').findOne({ isbn });
      if (existingBook) {
        throw new Error('Book with this ISBN already exists');
      }
    }

    const updatedFields = {
      title,
      author,
      isbn: isbn || '',
      publishedYear: publishedYear || null,
      genre: genre || '',
      updatedAt: new Date().toISOString()
    };

    await db.collection('books').updateOne(
      findQuery,
      { $set: updatedFields }
    );

    // Merge to return updatedBook object
    const updatedBook = { ...oldBook, ...updatedFields };

    return { updatedBook, oldBook };
  } catch (error) {
    console.error('Error updating book:', error);
    throw error;
  }
};

const deleteBook = async (id) => {
  try {
    const db = getDB();

    // Support deletion by MongoDB ObjectId or legacy id
    let deleteQuery;
    if (ObjectId && ObjectId.isValid(id)) {
      deleteQuery = { _id: new ObjectId(id) };
    } else {
      deleteQuery = { id };
    }

    const book = await db.collection('books').findOne(deleteQuery);

    if (!book) {
      throw new Error('Book not found');
    }

    await db.collection('books').deleteOne(deleteQuery);
    return book;
  } catch (error) {
    console.error('Error deleting book:', error);
    throw error;
  }
};

module.exports = {
  getAllBooks,
  getBookById,
  addBook,
  updateBook,
  deleteBook
};
