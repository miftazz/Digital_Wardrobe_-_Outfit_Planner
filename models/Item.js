const mongoose = require("mongoose");

module.exports = mongoose.model(
  "Item",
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
      category: {
        type: String,
        enum: ["Tops", "Bottoms", "Dresses", "Shoes", "Bags", "Accessories"],
        required: true,
      },
      color: {
        type: String,
        required: true,
        trim: true,
      },
      description: {
        type: String,
        default: "",
      },
      image: {
        type: Buffer,
        required: true,
      },
      mime: String,

      // Separate transparent image; original image remains unchanged.
      cutoutImage: Buffer,
      cutoutMime: String,
    },
    { timestamps: true },
  ),
);
