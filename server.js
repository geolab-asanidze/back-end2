require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Auth = require('./models/Auth');
const Todo = require('./models/Todo');
const authMiddleware = require('./middleware/auth');
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const app = express();
const port = process.env.PORT || 3001;

// MongoDB დაკავშირება
const mongoURI = process.env.MONGO_URI;

if (mongoURI) {
    mongoose.connect(mongoURI, { dbName: 'Portfolio' })
        .then(() => {
            console.log('MongoDB Portfolio ბაზასთან დაკავშირება წარმატებით განხორციელდა');
        })
        .catch((err) => {
            console.error('MongoDB-სთან დაკავშირების შეცდომა:', err);
        });
} else {
    console.warn('შენიშვნა: MONGO_URI არ არის მითითებული .env ფაილში');
}


app.use(cors({
    origin: [process.env.CLIENT_URL || 'http://localhost:5173']
}));
app.use(express.json());

app.use((req, res, next) => {
    const time = new Date().toISOString();
    console.log(`[${time}] ${req.method} ${req.originalUrl}`);
    next();
});

app.get('/', (req, res) => {
    res.send('Hello World!')
})

// რეგისტრაცია
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, role } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'იმეილი და პაროლი სავალდებულოა' });
        }

        const existingUser = await Auth.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            return res.status(409).json({ message: 'მომხმარებელი ამ იმეილით უკვე არსებობს' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newAuth = await Auth.create({
            email,
            password: hashedPassword,
            ...(role && { role })
        });

        const token = jwt.sign(
            { id: newAuth._id, email: newAuth.email, role: newAuth.role },
            process.env.JWT_SECRET || 'default_jwt_secret',
            { expiresIn: '7d' }
        );

        res.status(201).json({
            message: 'რეგისტრაცია წარმატებით განხორციელდა',
            token,
            user: {
                id: newAuth._id,
                email: newAuth.email,
                role: newAuth.role
            }
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errorMessages = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                message: 'ვალიდაციის შეცდომა',
                errors: errorMessages
            });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა რეგისტრაციისას',
            error: error.message
        });
    }
});

// ავტორიზაცია (Login)
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'იმეილი და პაროლი სავალდებულოა' });
        }

        const user = await Auth.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(401).json({ message: 'არასწორი იმეილი ან პაროლი' });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'არასწორი იმეილი ან პაროლი' });
        }

        const token = jwt.sign(
            { id: user._id, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'default_jwt_secret',
            { expiresIn: '7d' }
        );

        res.json({
            message: 'ავტორიზაცია წარმატებით განხორციელდა',
            token,
            user: {
                id: user._id,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({
            message: 'სერვერის შეცდომა ავტორიზაციისას',
            error: error.message
        });
    }
});

// მიმდინარე მომხმარებლის ინფორმაციის წამოღება ტოკენის მიხედვით
app.get('/api/auth/me', authMiddleware, async (req, res) => {
    try {
        const user = await Auth.findById(req.user.id).select('-password');

        if (!user) {
            return res.status(404).json({ message: 'მომხმარებელი ვერ მოიძებნა' });
        }

        res.json({ user });
    } catch (error) {
        res.status(500).json({
            message: 'სერვერის შეცდომა',
            error: error.message
        });
    }
});

// ყველა მომხმარებლის წამოღება
app.get('/api/users', authMiddleware, async (req, res) => {
    try {
        const users = await User.find();
        res.json(users);
    } catch (error) {
        res.status(500).json({
            message: 'მონაცემების წამოღების შეცდომა',
            error: error.message
        });
    }
});

// ერთი მომხმარებლის წამოღება ID-ის მიხედვით
app.get('/api/users/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'მომხმარებელი ვერ მოიძებნა' });
        }

        res.json(user);
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'არასწორი ID ფორმატი' });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა',
            error: error.message
        });
    }
});

app.post('/api/users', authMiddleware, async (req, res) => {
    try {
        const { firstName, lastName, age, position, email } = req.body;

        const newUser = await User.create({
            firstName,
            lastName,
            age,
            position,
            email
        });

        res.status(201).json({
            message: 'მომხმარებელი წარმატებით შეინახა ბაზაში',
            user: newUser
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errorMessages = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                message: 'ვალიდაციის შეცდომა',
                errors: errorMessages
            });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა მონაცემების შენახვისას',
            error: error.message
        });
    }
});

// მომხმარებლის განახლება ID-ის მიხედვით
app.put('/api/users/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { firstName, lastName, age, position, email } = req.body;

        const updatedUser = await User.findByIdAndUpdate(
            id,
            { firstName, lastName, age, position, email },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'მომხმარებელი ვერ მოიძებნა' });
        }

        res.json({
            message: 'მომხმარებელი წარმატებით განახლდა',
            user: updatedUser
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errorMessages = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                message: 'ვალიდაციის შეცდომა',
                errors: errorMessages
            });
        }

        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'არასწორი ID ფორმატი' });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა განახლებისას',
            error: error.message
        });
    }
});

// მომხმარებლის წაშლა ID-ის მიხედვით
app.delete('/api/users/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const deletedUser = await User.findByIdAndDelete(id);

        if (!deletedUser) {
            return res.status(404).json({ message: 'მომხმარებელი ვერ მოიძებნა' });
        }

        res.json({
            message: 'მომხმარებელი წარმატებით წაიშალა',
            user: deletedUser
        });
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'არასწორი ID ფორმატი' });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა წაშლისას',
            error: error.message
        });
    }
});

// ახალი ამოცანის დამატება (Gemini-ს მიერ მოკლე აღწერის გენერირებით)
app.post('/api/todos', async (req, res) => {
    try {
        const { title } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ message: 'სათაური სავალდებულოა' });
        }

        const response = await ai.models.generateContent({
            model: 'gemini-4-neon',
            contents: `დააგენერირე მოკლე, 1-2 წინადადებიანი აღწერა შემდეგი ამოცანის სათაურისთვის (იმავე ენაზე, რა ენაზეც სათაურია): "${title.trim()}"`
        });

        const description = response.text?.trim();
        if (!description) {
            return res.status(502).json({ message: 'აღწერის გენერირება ვერ მოხერხდა' });
        }

        const newTodo = await Todo.create({
            title: title.trim(),
            description
        });

        res.status(201).json({
            message: 'ამოცანა წარმატებით დაემატა',
            todo: newTodo
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errorMessages = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                message: 'ვალიდაციის შეცდომა',
                errors: errorMessages
            });
        }

        res.status(500).json({
            message: 'სერვერის შეცდომა ამოცანის დამატებისას',
            error: error.message
        });
    }
});

// ამოცანების სიის წამოღება
app.get('/api/todos', async (req, res) => {
    try {
        const todos = await Todo.find().sort({ createdAt: -1 });
        res.json(todos);
    } catch (error) {
        res.status(500).json({
            message: 'სერვერის შეცდომა ამოცანების წამოღებისას',
            error: error.message
        });
    }
});

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})