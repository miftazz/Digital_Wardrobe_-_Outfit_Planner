const mongoose = require("mongoose");

const piece = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    x: Number,
    y: Number,
    width: Number,
    height: Number,
    rotation: Number,
    removeBackground: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

module.exports = mongoose.model(
  "Outfit",
  new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true,
      },
      name: {
        type: String,
        required: true,
        trim: true,
      },
      description: {
        type: String,
        default: "",
      },
      isPublic: {
        type: Boolean,
        default: false,
      },
      canvasData: [piece],
    },
    { timestamps: true },
  ),
);
