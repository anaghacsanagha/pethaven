
import React, { useEffect, useState } from "react";
import { Container, Form, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import API from "../utils/api";
import { showSuccess } from "../utils/sweetAlert";

function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(() => {
    return JSON.parse(localStorage.getItem("pawhavenUser")) || {};
  });

  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: user.name || "",
    email: user.email || "",
    phone: user.phone || "",
  });

  const [isDark, setIsDark] = useState(
    () =>
      document
        .querySelector(".pawhaven-app")
        ?.classList.contains("dark-mode") || false
  );

  useEffect(() => {
    const app = document.querySelector(".pawhaven-app");
    if (!app) return;

    const observer = new MutationObserver(() => {
      setIsDark(app.classList.contains("dark-mode"));
    });

    observer.observe(app, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const theme = {
    background: isDark ? "#242424" : "#fffaf5",
    card: isDark ? "#303030" : "#ffffff",
    text: isDark ? "#f5eee7" : "#493b35",
    muted: isDark ? "#c0b5aa" : "#81736b",
    border: isDark ? "#4a4a4a" : "#eadfd5",
    input: isDark ? "#252525" : "#ffffff",
    inputText: isDark ? "#f5eee7" : "#493b35",
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // UPDATE PROFILE
  const handleSave = async (e) => {
    e.preventDefault();

    if (!user.id) {
      Swal.fire("Error", "User ID not found.", "error");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        `${API}/users/${encodeURIComponent(user.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      const updatedUser = {
        ...user,
        ...formData,
      };

      setUser(updatedUser);

      localStorage.setItem(
        "pawhavenUser",
        JSON.stringify(updatedUser)
      );

      const users =
        JSON.parse(localStorage.getItem("pawhavenUsers")) || [];

      const updatedUsers = users.map((item) =>
        String(item.id) === String(user.id)
          ? { ...item, ...formData }
          : item
      );

      localStorage.setItem(
        "pawhavenUsers",
        JSON.stringify(updatedUsers)
      );

      setEditMode(false);

      await showSuccess(
        "Profile Updated!",
        "Your profile details have been updated successfully."
      );
    } catch (error) {
      console.error("Profile update error:", error);

      Swal.fire(
        "Update Failed",
        "Unable to update your profile. Please try again.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "Logout?",
      text: "Are you sure you want to logout?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, Logout",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#789477",
      cancelButtonColor: "#81736b",
    });

    if (result.isConfirmed) {
      localStorage.removeItem("pawhavenUser");
      navigate("/login");
    }
  };

  // JSON SERVER HELPERS
  const getCollection = async (collection) => {
    const response = await fetch(`${API}/${collection}`);

    if (!response.ok) {
      throw new Error(`Unable to fetch ${collection}`);
    }

    return response.json();
  };

  const deleteRecord = async (collection, id) => {
    const response = await fetch(
      `${API}/${collection}/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );

    if (!response.ok) {
      throw new Error(`Unable to delete record from ${collection}`);
    }
  };

  // DELETE ACCOUNT
  const handleDeleteAccount = async () => {
    const result = await Swal.fire({
      title: "Delete Account?",
      html: `
        <p>This action cannot be undone.</p>
        <p>Your account, pet posts and related records will be deleted.</p>
        <strong>Are you sure you want to continue?</strong>
      `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, Delete Account",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#c62828",
      cancelButtonColor: "#81736b",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    if (!user.id) {
      Swal.fire("Error", "User ID not found.", "error");
      return;
    }

    try {
      setLoading(true);

      const userId = String(user.id);

      // 1. GET USER'S PETS
      const pets = await getCollection("pets");

      const myPets = pets.filter(
        (pet) => String(pet.ownerId) === userId
      );

      const myPetIds = new Set(
        myPets.map((pet) => String(pet.id))
      );

      // 2. GET RELATED DATA
      const [
        documents,
        appointments,
        adoptions,
      ] = await Promise.all([
        getCollection("petDocuments"),
        getCollection("vaccinationAppointments"),
        getCollection("adoptions"),
      ]);

      // 3. DELETE USER'S PET DOCUMENTS
      const myDocuments = documents.filter(
        (doc) =>
          String(doc.ownerId) === userId ||
          myPetIds.has(String(doc.petId))
      );

      await Promise.all(
        myDocuments.map((doc) =>
          deleteRecord("petDocuments", doc.id)
        )
      );

      // 4. DELETE USER'S VACCINATION APPOINTMENTS
      const myAppointments = appointments.filter(
        (item) => String(item.userId) === userId
      );

      await Promise.all(
        myAppointments.map((item) =>
          deleteRecord("vaccinationAppointments", item.id)
        )
      );

      // 5. DELETE RELATED ADOPTION RECORDS
      const myAdoptions = adoptions.filter(
        (item) =>
          String(item.userId) === userId ||
          String(item.applicantId) === userId ||
          String(item.ownerId) === userId ||
          myPetIds.has(String(item.petId))
      );

      await Promise.all(
        myAdoptions.map((item) =>
          deleteRecord("adoptions", item.id)
        )
      );

      // 6. DELETE USER'S PET POSTS
      await Promise.all(
        myPets.map((pet) =>
          deleteRecord("pets", pet.id)
        )
      );

      // 7. DELETE USER ACCOUNT
      await deleteRecord("users", user.id);

      // 8. REMOVE LOCAL USER DATA
      const users =
        JSON.parse(localStorage.getItem("pawhavenUsers")) || [];

      const updatedUsers = users.filter(
        (item) => String(item.id) !== userId
      );

      localStorage.setItem(
        "pawhavenUsers",
        JSON.stringify(updatedUsers)
      );

      localStorage.removeItem("pawhavenUser");
      localStorage.removeItem("pawhavenWishlist");

      await Swal.fire({
        title: "Account Deleted!",
        text: "Your account and associated data have been deleted successfully.",
        icon: "success",
        confirmButtonColor: "#789477",
      });

      navigate("/login", { replace: true });

    } catch (error) {
      console.error("Delete account error:", error);

      Swal.fire(
        "Deletion Failed",
        error.message ||
          "Unable to delete your account. Please try again.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    background: theme.input,
    color: theme.inputText,
    border: `1px solid ${theme.border}`,
    borderRadius: "8px",
    padding: "11px 13px",
    boxShadow: "none",
  };

  return (
    <div
      className="profile-page"
      style={{
        background: theme.background,
        color: theme.text,
        minHeight: "70vh",
        padding: "40px 0",
        transition: "all 0.3s ease",
      }}
    >
      <Container>
        <div
          className="profile-heading"
          style={{ textAlign: "center", marginBottom: "30px" }}
        >
          <p style={{ color: theme.muted }}>MY ACCOUNT</p>

          <h1 style={{ color: theme.text }}>My Profile</h1>

          <span style={{ color: theme.muted }}>
            Manage your PawHaven account details.
          </span>
        </div>

        <div
          className="profile-card"
          style={{
            background: theme.card,
            color: theme.text,
            border: `1px solid ${theme.border}`,
            borderRadius: "16px",
            padding: "35px",
            maxWidth: "600px",
            margin: "0 auto",
            boxShadow: isDark
              ? "0 4px 18px rgba(0,0,0,0.3)"
              : "0 4px 18px rgba(0,0,0,0.06)",
          }}
        >
          <div
            className="profile-avatar"
            style={{
              background: isDark ? "#536b52" : "#789477",
              color: "#ffffff",
              width: "85px",
              height: "85px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "35px",
              fontWeight: "bold",
              margin: "0 auto 15px",
            }}
          >
            {formData.name
              ? formData.name.charAt(0).toUpperCase()
              : "U"}
          </div>

          <h2 style={{ color: theme.text, textAlign: "center" }}>
            {formData.name}
          </h2>

          <p
            className="profile-email"
            style={{ color: theme.muted, textAlign: "center" }}
          >
            {formData.email}
          </p>

          <div
            className="profile-divider"
            style={{
              borderTop: `1px solid ${theme.border}`,
              margin: "25px 0",
            }}
          />

          {editMode ? (
            <Form onSubmit={handleSave} className="profile-form">
              <Form.Group>
                <Form.Label style={{ color: theme.text }}>
                  Full Name
                </Form.Label>

                <Form.Control
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  style={inputStyle}
                />
              </Form.Group>

              <Form.Group className="mt-3">
                <Form.Label style={{ color: theme.text }}>
                  Email Address
                </Form.Label>

                <Form.Control
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  style={inputStyle}
                />
              </Form.Group>

              <Form.Group className="mt-3">
                <Form.Label style={{ color: theme.text }}>
                  Phone Number
                </Form.Label>

                <Form.Control
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  style={inputStyle}
                />
              </Form.Group>

              <div
                className="profile-buttons"
                style={{
                  display: "flex",
                  gap: "10px",
                  marginTop: "25px",
                }}
              >
                <Button
                  type="submit"
                  disabled={loading}
                  className="profile-save-btn"
                  style={{
                    flex: 1,
                    background: "#789477",
                    border: "none",
                  }}
                >
                  {loading ? "Saving..." : "Save Changes"}
                </Button>

                <Button
                  type="button"
                  disabled={loading}
                  className="profile-cancel-btn"
                  onClick={() => {
                    setFormData({
                      name: user.name || "",
                      email: user.email || "",
                      phone: user.phone || "",
                    });
                    setEditMode(false);
                  }}
                  style={{
                    flex: 1,
                    background: isDark ? "#555555" : "#81736b",
                    border: "none",
                  }}
                >
                  Cancel
                </Button>
              </div>
            </Form>
          ) : (
            <>
              <div
                className="profile-details"
                style={{ display: "grid", gap: "18px" }}
              >
                {[
                  ["Full Name", formData.name],
                  ["Email Address", formData.email],
                  ["Phone Number", formData.phone || "Not added"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    style={{
                      background: isDark ? "#252525" : "#fffaf5",
                      border: `1px solid ${theme.border}`,
                      borderRadius: "9px",
                      padding: "13px 16px",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        color: theme.muted,
                        fontSize: "13px",
                        marginBottom: "5px",
                      }}
                    >
                      {label}
                    </span>

                    <strong style={{ color: theme.text }}>
                      {value}
                    </strong>
                  </div>
                ))}
              </div>

              <Button
                className="profile-edit-btn"
                disabled={loading}
                onClick={() => setEditMode(true)}
                style={{
                  width: "100%",
                  marginTop: "25px",
                  background: "#789477",
                  border: "none",
                }}
              >
                Edit Profile
              </Button>
            </>
          )}

          <Button
            className="profile-logout-btn"
            disabled={loading}
            onClick={handleLogout}
            style={{
              width: "100%",
              marginTop: "12px",
              background: "#c62828",
              border: "none",
            }}
          >
            Logout
          </Button>

          <div
            style={{
              borderTop: `1px solid ${theme.border}`,
              margin: "25px 0 18px",
            }}
          />

          <div style={{ textAlign: "center" }}>
            <p
              style={{
                color: theme.muted,
                fontSize: "13px",
                marginBottom: "12px",
              }}
            >
              Permanently remove your account and associated data.
            </p>

            <Button
              variant="outline-danger"
              disabled={loading}
              onClick={handleDeleteAccount}
              style={{
                width: "100%",
                borderRadius: "8px",
                padding: "10px",
              }}
            >
              {loading ? "Deleting..." : "Delete Account"}
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );
}

export default Profile;
