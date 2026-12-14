const mongoose = require('mongoose');

const todoSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'სათაური სავალდებულოა'],
            trim: true
        },
        description: {
            type: String,
            required: [true, 'აღწერა სავალდებულოა'],
            trim: true
        },
        completed: {
            type: Boolean,
            default: false
        }
    },
    {
        collection: 'Todos',
        timestamps: true
    }
);

module.exports = mongoose.model('Todo', todoSchema);
