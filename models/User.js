const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: [true, 'სახელი სავალდებულოა'],
            trim: true
        },
        lastName: {
            type: String,
            required: [true, 'გვარი სავალდებულოა'],
            trim: true
        },
        age: {
            type: Number,
            required: [true, 'ასაკი სავალდებულოა'],
            min: [0, 'ასაკი არ შეიძლება იყოს უარყოფითი რიცხვი']
        },
        position: {
            type: String,
            required: [true, 'პოზიცია სავალდებულოა'],
            trim: true
        },
        email: {
            type: String,
            required: false,
            trim: true,
            lowercase: true
        }
    },
    {
        timestamps: true,
        collection: 'Users' // ზუსტად Users ქოლექშენთან დასაკავშირებლად
    }
);

const User = mongoose.model('User', userSchema, 'Users');

module.exports = User;
