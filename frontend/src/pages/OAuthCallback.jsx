import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

// This page exists purely to receive the token from the URL
// It has no visible UI — it processes and redirects immediately
const OAuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const error = params.get("error");

    if (error) {
      navigate(`/login?error=${error}`);
      return;
    }

    if (token) {
      // Store access token exactly like we do after email/password login
      localStorage.setItem("accessToken", token);

      // Clean the token from the URL immediately
      // replaceState: changes URL without adding to browser history
      // (so pressing Back doesn't re-process the token)
      window.history.replaceState({}, document.title, "/oauth/callback");

      navigate("/dashboard");
    } else {
      navigate("/login?error=no_token");
    }
  }, [navigate]);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
      }}
    >
      <p>Completing login...</p>
    </div>
  );
};

export default OAuthCallback;
