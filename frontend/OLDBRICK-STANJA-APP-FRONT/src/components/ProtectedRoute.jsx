import { Navigate, useLocation } from "react-router-dom";
import { getToken, removeToken } from "../api/tokenStorage";
import { isTokenExpired } from "../utils/tokenExpiry";
import { canAccess, homeForRole, tokenRole } from "../utils/roles";

// props.roles: uloge koje smeju na rutu, npr. ["ADMIN"]; bez njega dovoljna je prijava.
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

  // Pogresna uloga: na svoju pocetnu (konobar nikad ne vidi admin stranice), task 031
  var role = tokenRole(token);
  if (!canAccess(role, props.roles)) {
    return <Navigate to={homeForRole(role)} replace />;
  }

  return props.children;
}

export default ProtectedRoute;
