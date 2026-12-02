import { Form } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import logoImg from '../assets/logo-centered-cropped.svg';
import { api } from '../utils/api';

function Header() {
    const { isSignedIn } = useAuth();

    async function handleLogout(event) {
        event.preventDefault();
        await api('http://localhost:3001/api/logout/', { method: 'POST' });
        window.location.href = '/';
    }

    return (
    <header className="p-3 text-bg-dark">
        <div className="container">
            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-lg-start">
                <a href="/" className="d-flex align-items-center mb-2 mb-lg-0 text-white text-decoration-none">
                    <img src={logoImg} alt="Logo" width="40" height="42" className="me-2" />
                    <span className="fs-4">Small Business Invoice Management</span>
                </a>

                <div className="d-flex ms-auto align-items-center">
                    <ul className="nav mb-2 mb-lg-0">
                        <li><a href="/" className="nav-link px-2 text-white">Home</a></li>
                        <li><a href="/invoices" className="nav-link px-2 text-white">Invoices</a></li>
                        <li><a href="/create-invoice" className="nav-link px-2 text-white">Create</a></li>
                    </ul>
                    <div className="text-end ms-3">
                        {isSignedIn && (
                            <Form id="logoutForm" onSubmit={handleLogout}>
                                <button type="submit" className="btn btn-outline-light">Logout</button>
                            </Form>
                        )}
                    </div>
                </div>
            </div>
        </div>
    </header>
    );
}

export default Header;