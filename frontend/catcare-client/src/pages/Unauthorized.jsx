import { Link } from "react-router-dom";

function Unauthorized() {
    return (
        <main>
            <h1>Access denied</h1>
            <p>You don't have permission to access this page.</p>
            <Link to="/">Return home</Link>
        </main>
    );
}

export default Unauthorized;