import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import NotificationBell from "../components/NotificationBell";

function Chat() {
  const [conversationHistory, setConversationHistory] = useState([]);
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);

  //Get user info from browser storage
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  //Store all chat messages
  const [messages, setMessages] = useState([
    {
      sender: "ai",
      text: `Hello ${user.full_name || "there"}! 👋 I'm your Digital O&M Assistant. How can I help you today?`,
    },
  ]);

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);

  //Form for logging a case manually
  const [showCaseForm, setShowCaseForm] = useState(false);
  const [caseContact, setCaseContact] = useState("");
  const [caseCategory, setCaseCategory] = useState("");
  const [caseSuccess, setCaseSuccess] = useState("");

  //Auto scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const handleSend = async () => {
    if (!question.trim()) return;

    const userMessage = { sender: "user", text: question };
    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      let response;
      let retries = 3;

      //Try up to 3 times automatically
      // Update conversation history with new user message
      const updatedHistory = [
        ...conversationHistory,
        { role: "user", content: question },
      ];

      // Try up to 3 times automatically
      while (retries > 0) {
        try {
          response = await axios.post(
            "http://localhost:8000/api/chat/",
            {
              question: question,
              reporter_name: user.full_name || "Anonymous",
              reporter_contact: user.email || "unknown",
              conversation_history: updatedHistory,
            },
            { timeout: 180000 },
          );
          break; // Success — stop retrying
        } catch (retryErr) {
          retries--;
          if (retries === 0) throw retryErr;
          // Wait 3 seconds before retrying
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }

      // Add AI response to conversation history
      setConversationHistory([
        ...updatedHistory,
        { role: "assistant", content: response.data.answer },
      ]);

      const data = response.data;

      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: data.answer,
          confidence: data.confidence,
          confidence_reason: data.confidence_reason,
          case_logged: data.case_logged,
        },
      ]);

      if (data.case_logged) {
        setMessages((prev) => [
          ...prev,
          {
            sender: "system",
            text: "⚠️ Your question has been logged. An O&M staff member will follow up with you shortly.",
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "system",
          text: "❌ Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) handleSend();
  };

  const handleLogCase = async () => {
    if (!caseContact || !question) return;
    try {
      await axios.post("http://localhost:8000/api/cases/", {
        reporter_name: user.full_name || "Anonymous",
        reporter_contact: caseContact,
        question: question,
        category: caseCategory,
      });
      setCaseSuccess(
        "✅ Case logged successfully! Staff will contact you soon.",
      );
      setShowCaseForm(false);
    } catch (err) {
      setCaseSuccess("❌ Failed to log case. Please try again.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Navbar */}
      <div className="navbar">
        <h1>🤖 Digital O&M Assistant</h1>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <span style={{ fontSize: "14px" }}>
            👤 {user.full_name || "User"}
          </span>
          <NotificationBell username={user.username} />
          <button onClick={() => setShowCaseForm(true)}>📝 Log Case</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </div>

      {/* Success message */}
      {caseSuccess && (
        <div className="alert-success" style={{ margin: "10px 20px" }}>
          {caseSuccess}
        </div>
      )}

      {/* Chat messages area */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        {messages.map((msg, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              justifyContent: msg.sender === "user" ? "flex-end" : "flex-start",
            }}
          >
            <div
              style={{
                maxWidth: "70%",
                padding: "12px 16px",
                borderRadius:
                  msg.sender === "user"
                    ? "18px 18px 4px 18px"
                    : "18px 18px 18px 4px",
                background:
                  msg.sender === "user"
                    ? "#1890ff"
                    : msg.sender === "system"
                      ? "#fff7e6"
                      : "white",
                color: msg.sender === "user" ? "white" : "#333",
                boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
                fontSize: "14px",
                lineHeight: "1.5",
                border: msg.sender === "system" ? "1px solid #ffd591" : "none",
              }}
            >
              {msg.sender === "ai" && (
                <div
                  style={{
                    fontSize: "11px",
                    color: "#888",
                    marginBottom: "4px",
                  }}
                >
                  🤖 OM Assistant
                  {msg.confidence === "high" && (
                    <span style={{ color: "#52c41a", marginLeft: "8px" }}>
                      ● High confidence{" "}
                      {msg.confidence_reason && `— ${msg.confidence_reason}`}
                    </span>
                  )}
                  {msg.confidence === "medium" && (
                    <span style={{ color: "#faad14", marginLeft: "8px" }}>
                      ● Medium confidence{" "}
                      {msg.confidence_reason && `— ${msg.confidence_reason}`}
                    </span>
                  )}
                  {msg.confidence === "low" && (
                    <span style={{ color: "#ff4d4f", marginLeft: "8px" }}>
                      ● Low confidence{" "}
                      {msg.confidence_reason && `— ${msg.confidence_reason}`}
                    </span>
                  )}
                </div>
              )}
              {msg.text}
            </div>
          </div>
        ))}

        {/* Loading bubble */}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div
              style={{
                padding: "12px 16px",
                borderRadius: "18px 18px 18px 4px",
                background: "white",
                boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
                color: "#888",
                fontSize: "14px",
              }}
            >
              🤖 Thinking... (this may take up to 1 minutes)
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Log Case Form */}
      {showCaseForm && (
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
          <div className="card" style={{ width: "400px" }}>
            <h3 style={{ marginBottom: "16px" }}>📝 Log a Case</h3>
            <div className="form-group">
              <label>Your contact (email/phone)</label>
              <input
                type="text"
                placeholder="your@email.com"
                value={caseContact}
                onChange={(e) => setCaseContact(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Category</label>
              <select
                value={caseCategory}
                onChange={(e) => setCaseCategory(e.target.value)}
              >
                <option value="">Select category</option>
                <option value="Account">Account</option>
                <option value="Network">Network</option>
                <option value="System">System</option>
                <option value="Security">Security</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button className="btn-primary" onClick={handleLogCase}>
                Submit
              </button>
              <button
                className="btn-danger"
                onClick={() => setShowCaseForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Quick question suggestions */}
      <div
        style={{
          padding: "8px 20px",
          background: "white",
          borderTop: "1px solid #f0f0f0",
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: "12px", color: "#888", alignSelf: "center" }}>
          Quick questions:
        </span>
        {[
          "What do I do if my account is frozen?",
          "What do I do if I cannot log in to the system?",
          "How do I reset my password?",
          "What do I do if the system is running very slowly?",
          "How do I request access to a new system or application?",
          "What do I do if I see an error message on screen?",
          "How do I connect to the VPN?",
          "What do I do if my computer is infected with a virus?",
          "How do I report a system outage?",
          "What are the O&M support hours?",
        ].map((q, i) => (
          <button
            key={i}
            onClick={() => setQuestion(q)}
            style={{
              padding: "4px 12px",
              borderRadius: "16px",
              border: "1px solid #1890ff",
              background: "white",
              color: "#1890ff",
              fontSize: "12px",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "#1890ff";
              e.target.style.color = "white";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "white";
              e.target.style.color = "#1890ff";
            }}
          >
            {q}
          </button>
        ))}
      </div>
      {/* Input area */}
      <div
        style={{
          padding: "16px 20px",
          background: "white",
          borderTop: "1px solid #f0f0f0",
          display: "flex",
          gap: "10px",
        }}
      >
        <input
          type="text"
          placeholder="Ask me anything about O&M..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyPress={handleKeyPress}
          style={{
            flex: 1,
            padding: "10px 16px",
            borderRadius: "24px",
            border: "1px solid #d9d9d9",
            outline: "none",
            fontSize: "14px",
          }}
        />
        <button
          className="btn-primary"
          onClick={handleSend}
          disabled={loading}
          style={{ width: "auto", borderRadius: "24px", padding: "10px 24px" }}
        >
          {loading ? "..." : "Send ➤"}
        </button>
      </div>
    </div>
  );
}

export default Chat;
