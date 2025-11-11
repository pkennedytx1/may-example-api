import express, { json, urlencoded } from "express"
import path from "path"
import jwt from "jsonwebtoken"
import { fileURLToPath } from "url"
import { ApolloServer } from '@apollo/server'
import { startStandaloneServer } from '@apollo/server/standalone'
import { MongoClient, ObjectId } from 'mongodb'
import cors from 'cors'
import bcrypt from 'bcrypt'
import  { auth as auth0 } from 'express-openid-connect';
import dotenv from 'dotenv';
dotenv.config();

// ------ App Initialization ------
const app = express();
const port = 8001;
const JWT_SECRET = process.env.JWT_SECRET || "onionsandgarlic"
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017'
const DB_NAME = 'basic_api'

// MongoDB connection
let db;
let usersCollection;

// ------ File Initialization
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// --------- AUTH0 Configuration ----------
const auth0config = {
  authRequired: process.env.AUTH_REQUIRED,
  auth0Logout: process.env.AUTH0_LOGOUT,
  secret: process.env.SECRET,
  baseURL: process.env.BASE_URL,
  clientID: process.env.CLIENT_ID,
  issuerBaseURL: process.env.ISSUER_BASE_URL,
};

// ------ GraphQL Schema ------
const typeDefs = `
  type User {
    id: ID!
    username: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    me: User
    users: [User!]!
    hello: String!
  }

  type Mutation {
    login(username: String!, password: String!): AuthPayload!
    createUser(username: String!, password: String!): User!
  }
`

// ------ MongoDB Connection Function ------
async function connectToMongo() {
  try {
    console.log('Connecting to MongoDB...')
    const client = new MongoClient(MONGODB_URI)
    await client.connect()
    console.log('✅ Connected to MongoDB successfully!')
    
    db = client.db(DB_NAME)
    usersCollection = db.collection('users')
    
    // Initialize with default users if collection is empty
    const userCount = await usersCollection.countDocuments()
    if (userCount === 0) {
      console.log('Initializing default users...')
      await usersCollection.insertMany([
        { username: "alice", password: "123456" },
        { username: "bob", password: "password" }
      ])
      console.log('✅ Default users created!')
    }
    
    return client
  } catch (error) {
    console.error('❌ MongoDB connection error:', error)
    throw error
  }
}

// ------ GraphQL Resolvers ------
const resolvers = {
  Query: {
    hello: () => 'Hello from GraphQL!',
    me: async (parent, args, context) => {
      if (!context.user) {
        throw new Error('Not authenticated')
      }
      const user = await usersCollection.findOne({ username: context.user.username })
      if (!user) {
        throw new Error('User not found')
      }
      return { id: user._id.toString(), username: user.username }
    },
    users: async (parent, args, context) => {
      if (!context.user) {
        throw new Error('Not authenticated')
      }
      const allUsers = await usersCollection.find({}).toArray()
      return allUsers.map(user => ({ id: user._id.toString(), username: user.username }))
    }
  },
  Mutation: {
    login: async (parent, { username, password }) => {
      const user = await usersCollection.findOne({ username })
      if (!user) {
        throw new Error('User not found')
      }
      
      const isValidPassword = await bcrypt.compare(password, user.password)
      if (!isValidPassword) {
        throw new Error('Invalid password')
      }

      const token = jwt.sign({ sub: user._id.toString(), username: user.username }, JWT_SECRET, {
        expiresIn: "10m"
      })

      return {
        token,
        user: { id: user._id.toString(), username: user.username }
      }
    },
    createUser: async (parent, { username, password }) => {
      // Check if user already exists
      const existingUser = await usersCollection.findOne({ username })
      if (existingUser) {
        throw new Error('Username already exists')
      }

      // Hash the password
      const hashedPassword = await bcrypt.hash(password, 10)

      // Create the user
      const result = await usersCollection.insertOne({
        username,
        password: hashedPassword
      })

      return {
        id: result.insertedId.toString(),
        username
      }
    }
  }
}

// ------ Middleware ------
// --- global middleware ---
app.use(json())
app.use(urlencoded())
app.use(auth0(auth0config))
// --- custom middleware ---
const auth = (req, res, next) => {
  const authHeader = req.headers["authorization"]
  if (!authHeader) return res.status(401).json({ error: "No auth header given"})

  console.log("Auth-Header:", authHeader)
  const token = authHeader.split(" ")[1]
  if (!token) return res.status(401).json({ error: "Missing token" })

  try {
    const creds = jwt.verify(token, JWT_SECRET)
    req.user = creds
    next()
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" })
  }
}

// --- custom auth0 middleware ---
const auth0Check = (req, res, next) => {
  if (req.oidc.isAuthenticated()) next()
  return res.status(401).json({ errors: "Invalid User - Auth0" })
}

// ------ Supporting Code ------

// ------ Route Handlers ------
// ---------> Open Routes
app.get("/", (req, res) => {
  return res.status(200).json({ message: "successfully hit the basic-api" })
})

app.post("/example-post", (req, res) => {
  console.log(req.body)
  return res.status(200).json({ message: "successfully hit the example-post" })
})

app.post("/login", async (req, res) => {
  const credentials = req.body

  const user = await usersCollection.findOne({ username: credentials.username })
  if (!user) {
    return res.status(401).json({ error: "User not found" })
  }

  const hashedPassword = await bcrypt.hash(password, 10)
  const isValidPassword = await bcrypt.compare(credentials.password, hashedPassword)
  if (!isValidPassword) {
    return res.status(401).json({ error: "Invalid password" })
  }

  const token = jwt.sign({ sub: user._id.toString(), username: user.username }, JWT_SECRET, {
    expiresIn: "10m"
  })

  res.json({ token })
})

app.post("/createUser", async (req, res) => {
  const { username, password } = req.body

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" })
  }

  // Check if user already exists
  const existingUser = await usersCollection.findOne({ username })
  if (existingUser) {
    return res.status(409).json({ error: "Username already exists" })
  }

  // Hash the password
  const hashedPassword = await bcrypt.hash(password, 10)

  // Create the user
  const result = await usersCollection.insertOne({
    username,
    password: hashedPassword
  })

  res.status(201).json({
    id: result.insertedId.toString(),
    username
  })
})

// --------- Auth0 Routes ---------
// req.isAuthenticated is provided from the auth router
app.get('/auth0login', auth0Check, (req, res) => {
  res.status(201).json({ message: "Authenticated" })
});

// ---------> Protected Routes
app.get("/howdy", auth, (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"))
})


// ------ Apollo Server Setup ------
const apolloServer = new ApolloServer({
  typeDefs,
  resolvers,
  introspection: true,
})

// ------ Server Generation ------
async function startServer() {
  try {
    // Connect to MongoDB first
    await connectToMongo()
    
    // Start Express server
    app.listen(port, () => {
      console.log(`🚀 Express server running at http://localhost:${port}`)
    })

    // Start Apollo Server on a different port
    const { url } = await startStandaloneServer(apolloServer, {
      listen: { port: 4001 },
      context: async ({ req }) => {
        const authHeader = req.headers.authorization
        if (authHeader) {
          const token = authHeader.split(' ')[1]
          try {
            const user = jwt.verify(token, JWT_SECRET)
            return { user }
          } catch (err) {
            return {}
          }
        }
        return {}
      },
    })

    console.log(`🚀 GraphQL server ready at ${url}`)
    console.log('✅ All servers are running and connected to MongoDB!')
  } catch (error) {
    console.error('Error starting server:', error)
    process.exit(1)
  }
}

startServer().catch(error => {
  console.error('Error starting server:', error)
  process.exit(1)
})
