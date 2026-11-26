
const jsonServer = require("json-server");
const bodyParser = require("body-parser");
const path = require("path");
const cors = require("cors");

const server = jsonServer.create();

// CORS configuration
server.use(cors({
  origin: "https://pawhaven-three.vercel.app",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// Use deployment database
const router = jsonServer.router(
  path.join(__dirname, "db.deploy.json")
);

// Middleware
server.use(
  jsonServer.defaults({
    bodyParser: false,
  })
);

server.use(bodyParser.json({ limit: "20mb" }));

server.use(
  bodyParser.urlencoded({
    extended: true,
    limit: "20mb",
  })
);

// Health check
server.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PawHaven JSON Server is running!",
  });
});

// Delete account and all related data
server.delete("/delete-account/:id", async (req, res) => {
  try {
    const userId = String(req.params.id);
    const db = router.db;

    const user = db
      .get("users")
      .find((item) => String(item.id) === userId)
      .value();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const userEmail = String(user.email || "").toLowerCase();

    const ownedPets = db
      .get("pets")
      .filter((pet) => String(pet.ownerId) === userId)
      .value();

    const petIds = ownedPets.map((pet) => String(pet.id));

    const isUser = (value) =>
      value !== undefined &&
      value !== null &&
      String(value) === userId;

    const isOwnedPet = (value) =>
      value !== undefined &&
      value !== null &&
      petIds.includes(String(value));

    // Delete adoption records
    db.get("adoptions")
      .remove((item) =>
        isUser(item.userId) ||
        isUser(item.applicantId) ||
        isUser(item.adopterId) ||
        isUser(item.ownerId) ||
        isOwnedPet(item.petId)
      )
      .write();

    // Delete pet documents
    db.get("petDocuments")
      .remove((item) =>
        isUser(item.userId) ||
        isUser(item.ownerId) ||
        isOwnedPet(item.petId)
      )
      .write();

    // Delete vaccination appointments
    db.get("vaccinationAppointments")
      .remove((item) =>
        isUser(item.userId) ||
        isUser(item.ownerId) ||
        isOwnedPet(item.petId)
      )
      .write();

    // Delete messages
    db.get("messages")
      .remove((item) =>
        isUser(item.userId) ||
        isUser(item.senderId) ||
        String(item.email || "").toLowerCase() === userEmail
      )
      .write();

    // Delete user's pets
    db.get("pets")
      .remove((pet) => String(pet.ownerId) === userId)
      .write();

    // Delete user
    db.get("users")
      .remove((item) => String(item.id) === userId)
      .write();

    return res.status(200).json({
      success: true,
      message: "Account and related data deleted successfully",
    });

  } catch (error) {
    console.error("Delete account error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete account",
    });
  }
});

// JSON Server routes
server.use(router);

// Render port configuration
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PawHaven server running on port ${PORT}`);
  console.log(`Pets: /pets`);
  console.log(`Users: /users`);
  console.log(`Adoptions: /adoptions`);
  console.log(`Messages: /messages`);
  console.log(`Pet Documents: /petDocuments`);
  console.log(`Vaccination: /vaccinationAppointments`);
});
