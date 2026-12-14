import { Navigate, useLocation } from "react-router-dom";
import { getToken, removeToken } from "../api/tokenStorage";
import { isTokenExpired } from "../utils/tokenExpiry";

function ProtectedRoute(props) {
  var location = useLocation();
  var token = getToken();

  // Istekao token: odmah na prijavu, pa nazad na istu stranicu (task 029)
  if (token && isTokenExpired(token)) {
    removeToken();
    token = null;
  }

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return props.children;
}

export default ProtectedRoute;
