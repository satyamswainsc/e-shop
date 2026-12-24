const express = require("express");
const Product = require("../models/Product");

const router = express.Router();

const categoryGroups = {
  telephones: ["smartphones"],
  "connected objects": ["wireless devices", "smart home", "power banks"],
  connectivity: ["internet"],
  tablets: ["tablets"],
  accessories: ["accessories", "chargers", "gaming", "tv & audio"],
};

router.get("/categories", async (req, res) => {
  try {
    const products = await Product.find({
      category: { $type: "string", $ne: "" },
    })
      .select("category image")
      .sort({ _id: 1 })
      .lean()
      .exec();
    const categories = new Map();

    products.forEach(({ category, image }) => {
      const label = category.trim();
      if (label && !categories.has(label)) {
        categories.set(label, {
          label,
          filterValue: label,
          image: image || "",
        });
      }
    });

    return res.json([...categories.values()]);
  } catch (error) {
    console.error("Product categories query failed:", error);
    return res.status(500).json({ message: "Categories could not be loaded." });
  }
});

function splitFilter(value) {
  return typeof value === "string"
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePrice(value) {
  if (value === undefined || value === "") return null;
  if (typeof value !== "string") return NaN;

  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : NaN;
}

router.get("/", async (req, res) => {
  const { brand, category, maxPrice, minPrice, new: newArrivals, q, sort } =
    req.query;
  const collection =
    req.query.collection === undefined ? "" : req.query.collection;
  const query = typeof q === "string" ? q.trim() : "";
  const brands = splitFilter(brand);
  const requestedCategories = splitFilter(category).map((value) =>
    value.toLowerCase()
  );
  const minimum = parsePrice(minPrice);
  const maximum = parsePrice(maxPrice);
  const sortOrder = typeof sort === "string" ? sort : "";

  if (
    Number.isNaN(minimum) ||
    Number.isNaN(maximum) ||
    (minimum !== null && maximum !== null && minimum > maximum) ||
    typeof collection !== "string" ||
    !["", "best-for-you"].includes(collection) ||
    !["", "price-asc", "price-desc"].includes(sortOrder) ||
    (newArrivals !== undefined &&
      (typeof newArrivals !== "string" ||
        !["true", "false", "1", "0"].includes(newArrivals)))
  ) {
    return res.status(400).json({ message: "Invalid product filters." });
  }

  const filter = {};

  if (!query && brands.length > 0) {
    filter.brand = {
      $in: brands.map((value) => new RegExp(`^${escapeRegex(value)}$`, "i")),
    };
  }

  if (!query && requestedCategories.length > 0) {
    const expandedCategories = [
      ...new Set(
        requestedCategories.flatMap(
          (value) => categoryGroups[value] || [value]
        )
      ),
    ];
    filter.category = {
      $in: expandedCategories.map(
        (value) => new RegExp(`^${escapeRegex(value)}$`, "i")
      ),
    };
  }

  if (query) {
    const search = new RegExp(escapeRegex(query), "i");
    filter.$or = [
      { title: search },
      { brand: search },
      { category: search },
    ];
  }

  if (collection === "best-for-you") {
    filter.bestForYou = true;
  }

  if (minimum !== null || maximum !== null) {
    filter.price = {};
    if (minimum !== null) filter.price.$gte = minimum;
    if (maximum !== null) filter.price.$lte = maximum;
  }

  if (!query && ["true", "1"].includes(newArrivals)) {
    filter.badge = /^new$/i;
  }

  try {
    const productsQuery = Product.find(filter).select(
      "-_id -createdAt -updatedAt"
    );

    if (sortOrder === "price-asc") productsQuery.sort({ price: 1 });
    if (sortOrder === "price-desc") productsQuery.sort({ price: -1 });
    if (!sortOrder && collection === "best-for-you") {
      productsQuery.sort({ rating: -1, id: 1 });
    }

    const products = await productsQuery.lean().exec();
    return res.json(products);
  } catch (error) {
    console.error("Product query failed:", error);
    return res.status(500).json({ message: "Products could not be loaded." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findOne({ id: req.params.id })
      .select("-_id -createdAt -updatedAt")
      .lean()
      .exec();

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json(product);
  } catch (error) {
    console.error("Product lookup failed:", error);
    return res.status(500).json({ message: "Product could not be loaded." });
  }
});

module.exports = router;
