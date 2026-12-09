const router = require("express").Router();
const multer = require("multer");
const Item = require("../models/Item");
const Outfit = require("../models/Outfit");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 1,
  },
});

const run = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);

const owner = (req) => ({ userId: req.session.userId });

function fields(body) {
  return {
    name: body.name,
    category: body.category,
    color: body.color,
    description: body.description || "",
  };
}

function valid(body) {
  return (
    typeof body.name === "string" &&
    body.name.trim() &&
    body.name.length <= 100 &&
    typeof body.color === "string" &&
    body.color.trim() &&
    body.color.length <= 50 &&
    typeof (body.description || "") === "string" &&
    (body.description || "").length <= 1000
  );
}

// Get all clothing items.
router.get(
  "/",
  run(async (req, res) => {
    res.json(
      await Item.find(owner(req))
        .select("-image -mime -cutoutImage -cutoutMime")
        .sort({ createdAt: -1 }),
    );
  }),
);

// Upload clothing.
router.post(
  "/",
  upload.single("image"),
  run(async (req, res) => {
    if (!valid(req.body) || !req.file)
      return res.status(400).json({
        error: "Enter clothing details and choose an image.",
      });

    const b = req.file.buffer;
    let mime;

    if (b[0] === 255 && b[1] === 216 && b[2] === 255) mime = "image/jpeg";
    else if (
      b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    )
      mime = "image/png";
    else if (
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP"
    )
      mime = "image/webp";
    else
      return res.status(400).json({
        error: "Use JPEG, PNG or WebP images.",
      });

    const item = await Item.create({
      ...fields(req.body),
      ...owner(req),
      image: b,
      mime,
    });

    res.status(201).json({ _id: item._id });
  }),
);

// Display original or transparent clothing image.
router.get(
  "/:id/image",
  run(async (req, res) => {
    const item = await Item.findOne({
      _id: req.params.id,
      ...owner(req),
    });

    if (!item) return res.sendStatus(404);

    const useCutout = req.query.cutout === "1";

    const image = useCutout ? item.cutoutImage : item.image;
    const mime = useCutout ? item.cutoutMime : item.mime;

    if (!image) return res.sendStatus(404);

    res
      .set({
        "Content-Type": mime,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      })
      .send(image);
  }),
);

// Save transparent PNG separately; never overwrite original image.
router.put(
  "/:id/cutout",
  run(async (req, res) => {
    const image = req.body.image;

    if (
      typeof image !== "string" ||
      !image.startsWith("data:image/png;base64,")
    ) {
      return res.status(400).json({
        error: "Invalid processed image.",
      });
    }

    const base64 = image.slice("data:image/png;base64,".length);

    if (
      !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
      base64.length > 4 * 1024 * 1024
    ) {
      return res.status(400).json({
        error: "Invalid or oversized image.",
      });
    }

    const buffer = Buffer.from(base64, "base64");

    if (
      !buffer.length ||
      buffer.length > 3 * 1024 * 1024 ||
      !buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
      return res.status(400).json({
        error: "Invalid PNG image.",
      });
    }

    const item = await Item.findOne({
      _id: req.params.id,
      ...owner(req),
    });

    if (!item) return res.sendStatus(404);

    item.cutoutImage = buffer;
    item.cutoutMime = "image/png";

    await item.save();

    res.json({ ok: true });
  }),
);

// Edit clothing details.
router.put(
  "/:id",
  run(async (req, res) => {
    if (!valid(req.body))
      return res.status(400).json({
        error: "Invalid clothing details.",
      });

    const item = await Item.findOneAndUpdate(
      {
        _id: req.params.id,
        ...owner(req),
      },
      fields(req.body),
      { runValidators: true },
    );

    if (!item) return res.sendStatus(404);

    res.json({ ok: true });
  }),
);

// Delete clothing.
router.delete(
  "/:id",
  run(async (req, res) => {
    if (
      await Outfit.exists({
        ...owner(req),
        "canvasData.itemId": req.params.id,
      })
    ) {
      return res.status(409).json({
        error: "Remove this item from saved outfits before deleting it.",
      });
    }

    const item = await Item.findOneAndDelete({
      _id: req.params.id,
      ...owner(req),
    });

    if (!item) return res.sendStatus(404);

    res.json({ ok: true });
  }),
);

module.exports = router;
