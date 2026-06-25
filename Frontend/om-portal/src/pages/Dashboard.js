import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import NotificationBell from '../components/NotificationBell';

function Dashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  //Which tab is active
  const [activeTab, setActiveTab] = useState("cases");

  //Cases data
  const [cases, setCases] = useState([]);
  const [casesLoading, setCasesLoading] = useState(true);

  //Accounts data
  const [accounts, setAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  //New account form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAccount, setNewAccount] = useState({
    full_name: "",
    employee_id: "",
    email: "",
    phone: "",
    department: "",
    username: "",
    password: "",
    is_admin: false,
  });
  const [formMessage, setFormMessage] = useState("");

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  //Load cases
  const loadCases = async () => {
    try {
      const response = await axios.get("http://localhost:8000/api/cases/");
      setCases(response.data);
    } catch (err) {
      console.error("Failed to load cases");
    } finally {
      setCasesLoading(false);
    }
  };

  //Load accounts
  const loadAccounts = async () => {
    try {
      const response = await axios.get(
        `http://localhost:8000/api/accounts/?search=${searchTerm}`,
      );
      setAccounts(response.data);
    } catch (err) {
      console.error("Failed to load accounts");
    } finally {
      setAccountsLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, []);
  //eslint-disable-next-line
  useEffect(() => {
    loadAccounts();
  }, [searchTerm]);

  //Resolve a case
  const resolveCase = async (caseId) => {
    const resolution = prompt("Enter resolution notes:");
    if (!resolution) return;
    try {
      await axios.put(`http://localhost:8000/api/cases/${caseId}`, {
        status: "resolved",
        resolution: resolution,
        assigned_to: user.full_name,
      });
      loadCases();
    } catch (err) {
      alert("Failed to resolve case");
    }
  };

  //Freeze an account
  const freezeAccount = async (accountId) => {
    if (!window.confirm("Are you sure you want to freeze this account?"))
      return;
    try {
      await axios.delete(`http://localhost:8000/api/accounts/${accountId}`);
      loadAccounts();
    } catch (err) {
      alert("Failed to freeze account");
    }
  };

  //Create new account
  const createAccount = async () => {
    try {
      await axios.post("http://localhost:8000/api/accounts/", newAccount);
      setFormMessage("✅ Account created successfully!");
      setNewAccount({
        full_name: "",
        employee_id: "",
        email: "",
        phone: "",
        department: "",
        username: "",
        password: "",
        is_admin: false,
      });
      loadAccounts();
      setTimeout(() => {
        setShowAddForm(false);
        setFormMessage("");
      }, 2000);
    } catch (err) {
      setFormMessage(
        "❌ " + (err.response?.data?.detail || "Failed to create account"),
      );
    }
  };

  //Status badge colors
  const statusColor = (status) => {
    if (status === "resolved") return "#52c41a";
    if (status === "in_progress") return "#faad14";
    return "#ff4d4f";
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f0f2f5" }}>
      {/* Navbar */}
      <div className="navbar">
        <h1>⚙️ O&M Admin Dashboard</h1>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <span style={{ fontSize: "14px" }}>
            👤 {user.full_name || "Admin"}
          </span>
          <NotificationBell username={user.username} />
          <button onClick={() => navigate("/analytics")}>📊 Analytics</button>
          <button onClick={() => navigate("/tickets")}>🎫 Tickets</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </div>

      {/* Stats bar */}
      <div
        style={{
          display: "flex",
          gap: "16px",
          padding: "20px 24px",
        }}
      >
        {[
          { label: "Total Cases", value: cases.length, color: "#1890ff" },
          {
            label: "Open Cases",
            value: cases.filter((c) => c.status === "open").length,
            color: "#ff4d4f",
          },
          {
            label: "Resolved",
            value: cases.filter((c) => c.status === "resolved").length,
            color: "#52c41a",
          },
          { label: "Total Accounts", value: accounts.length, color: "#722ed1" },
        ].map((stat, i) => (
          <div
            key={i}
            className="card"
            style={{ flex: 1, textAlign: "center" }}
          >
            <div
              style={{ fontSize: "28px", fontWeight: "700", color: stat.color }}
            >
              {stat.value}
            </div>
            <div style={{ fontSize: "13px", color: "#888", marginTop: "4px" }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div
        style={{
          padding: "0 24px",
          marginBottom: "16px",
          display: "flex",
          gap: "8px",
        }}
      >
        {["cases", "accounts"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "8px 24px",
              borderRadius: "6px",
              border: "none",
              cursor: "pointer",
              fontWeight: "600",
              fontSize: "14px",
              background: activeTab === tab ? "#1890ff" : "white",
              color: activeTab === tab ? "white" : "#333",
              boxShadow: "0 2px 4px rgba(0,0,0,0.08)",
            }}
          >
            {tab === "cases" ? "📋 Cases" : "👥 Accounts"}
          </button>
        ))}
      </div>

      <div style={{ padding: "0 24px 24px" }}>
        {/* ── CASES TAB ── */}
        {activeTab === "cases" && (
          <div className="card">
            <h3 style={{ marginBottom: "16px" }}>📋 All Cases</h3>
            {casesLoading ? (
              <p>Loading cases...</p>
            ) : cases.length === 0 ? (
              <p style={{ color: "#888" }}>No cases found.</p>
            ) : (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "14px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#fafafa",
                      borderBottom: "2px solid #f0f0f0",
                    }}
                  >
                    {[
                      "ID",
                      "Reporter",
                      "Question",
                      "Category",
                      "Status",
                      "Actions",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 12px",
                          textAlign: "left",
                          fontWeight: "600",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr
                      key={c.id}
                      style={{ borderBottom: "1px solid #f0f0f0" }}
                    >
                      <td style={{ padding: "10px 12px" }}>#{c.id}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <div>{c.reporter_name}</div>
                        <div style={{ fontSize: "12px", color: "#888" }}>
                          {c.reporter_contact}
                        </div>
                      </td>
                      <td style={{ padding: "10px 12px", maxWidth: "250px" }}>
                        <div
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {c.question}
                        </div>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {c.category || "—"}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            background: statusColor(c.status),
                            color: "white",
                            padding: "2px 10px",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {c.status !== "resolved" && (
                          <button
                            className="btn-success"
                            onClick={() => resolveCase(c.id)}
                          >
                            ✓ Resolve
                          </button>
                        )}
                        {c.resolution && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#888",
                              marginTop: "4px",
                            }}
                          >
                            {c.resolution}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ── ACCOUNTS TAB ── */}
        {activeTab === "accounts" && (
          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "16px",
              }}
            >
              <h3>👥 O&M Accounts</h3>
              <button
                className="btn-primary"
                style={{ width: "auto", padding: "8px 16px" }}
                onClick={() => setShowAddForm(true)}
              >
                + Add Account
              </button>
            </div>

            {/* Search box */}
            <div className="form-group">
              <input
                type="text"
                placeholder="Search by name, username or employee ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {accountsLoading ? (
              <p>Loading accounts...</p>
            ) : accounts.length === 0 ? (
              <p style={{ color: "#888" }}>No accounts found.</p>
            ) : (
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "14px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#fafafa",
                      borderBottom: "2px solid #f0f0f0",
                    }}
                  >
                    {[
                      "Name",
                      "Employee ID",
                      "Department",
                      "Username",
                      "Role",
                      "Status",
                      "Actions",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 12px",
                          textAlign: "left",
                          fontWeight: "600",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <tr
                      key={a.id}
                      style={{ borderBottom: "1px solid #f0f0f0" }}
                    >
                      <td style={{ padding: "10px 12px" }}>
                        <div>{a.full_name}</div>
                        <div style={{ fontSize: "12px", color: "#888" }}>
                          {a.email}
                        </div>
                      </td>
                      <td style={{ padding: "10px 12px" }}>{a.employee_id}</td>
                      <td style={{ padding: "10px 12px" }}>
                        {a.department || "—"}
                      </td>
                      <td style={{ padding: "10px 12px" }}>{a.username}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            background: a.is_admin ? "#722ed1" : "#1890ff",
                            color: "white",
                            padding: "2px 10px",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        >
                          {a.is_admin ? "Admin" : "User"}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span
                          style={{
                            background: a.is_active ? "#52c41a" : "#ff4d4f",
                            color: "white",
                            padding: "2px 10px",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        >
                          {a.is_active ? "Active" : "Frozen"}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        {a.is_active && (
                          <button
                            className="btn-danger"
                            onClick={() => freezeAccount(a.id)}
                          >
                            🔒 Freeze
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add Account Modal */}
      {showAddForm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            className="card"
            style={{ width: "480px", maxHeight: "90vh", overflowY: "auto" }}
          >
            <h3 style={{ marginBottom: "16px" }}>➕ Add New Account</h3>
            {formMessage && (
              <div
                className={
                  formMessage.includes("✅") ? "alert-success" : "alert-error"
                }
              >
                {formMessage}
              </div>
            )}
            {[
              { label: "Full Name", key: "full_name", type: "text" },
              { label: "Employee ID", key: "employee_id", type: "text" },
              { label: "Email", key: "email", type: "email" },
              { label: "Phone", key: "phone", type: "text" },
              { label: "Department", key: "department", type: "text" },
              { label: "Username", key: "username", type: "text" },
              { label: "Password", key: "password", type: "password" },
            ].map((field) => (
              <div className="form-group" key={field.key}>
                <label>{field.label}</label>
                <input
                  type={field.type}
                  value={newAccount[field.key]}
                  onChange={(e) =>
                    setNewAccount({
                      ...newAccount,
                      [field.key]: e.target.value,
                    })
                  }
                />
              </div>
            ))}
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={newAccount.is_admin}
                  onChange={(e) =>
                    setNewAccount({ ...newAccount, is_admin: e.target.checked })
                  }
                  style={{ marginRight: "8px" }}
                />
                Is Admin (O&M Staff)?
              </label>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button className="btn-primary" onClick={createAccount}>
                Create Account
              </button>
              <button
                className="btn-danger"
                onClick={() => {
                  setShowAddForm(false);
                  setFormMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
