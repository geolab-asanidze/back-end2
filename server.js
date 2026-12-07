require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const User = require('./models/User');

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
    origin: ['http://localhost:5173']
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

// ყველა მომხმარებლის წამოღება
app.get('/api/users', async (req, res) => {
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
app.get('/api/users/:id', async (req, res) => {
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

app.post('/api/users', async (req, res) => {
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
app.put('/api/users/:id', async (req, res) => {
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
app.delete('/api/users/:id', async (req, res) => {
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

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})