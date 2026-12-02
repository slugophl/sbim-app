import { Table, Container, Row, Col, Card, Form, Button, OverlayTrigger, Tooltip, Alert, Modal } from 'react-bootstrap';
import { Pencil, Trash, Floppy, XCircle } from 'react-bootstrap-icons';
import { Chart as ChartJS, ArcElement, Tooltip as TooltipJS, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';

function Invoices() {
    const [invoices, setInvoices] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [editingIdForSuccessMsg, setEditingIdForSuccessMsg] = useState(null);
    const [deleteId, setDeleteId] = useState(null)
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showEditInvoiceSuccess, setShowEditInvoiceSuccess] = useState(false);
    const [showDeleteInvoiceSuccess, setShowDeleteInvoiceSuccess] = useState(false);
    const [showEditInvoiceFail, setShowEditInvoiceFail] = useState(false);
    const [isEditingInvoice, setIsEditingInvoice] = useState(false);
    const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);

    const {user, isSignedIn} = useAuth();

    const DEFAULT_DELETE_INVOICE_FAIL_MSG = 'Failed to delete invoice! Please try again.'
    const DEFAULT_EDIT_INVOICE_FAIL_MSG = 'Failed to edit invoice! Please try again.';
    const [editInvoiceErrorMessage, setEditInvoiceErrorMessage] = useState(DEFAULT_EDIT_INVOICE_FAIL_MSG);

    ChartJS.register(ArcElement, TooltipJS, Legend);

    async function loadInvoices() {
        try {
            const data = await api('http://localhost:3001/api/invoices');
            setInvoices(data);
        } catch (error) {
            console.error('Failed to load invoices: ', error);
        }
    }

    useEffect(() => {
        loadInvoices();
    }, []);

    async function handleSave(event) {
        event.preventDefault();
        setIsEditingInvoice(true);

        const formData = new FormData(event.target);
        const invoiceData = {
            customerName: formData.get('customerName'),
            customerEmail: formData.get('customerEmail'),
            invoiceDate: formData.get('invoiceDate'),
            dueDate: formData.get('dueDate'),
            invoiceAmount: Number(formData.get('invoiceAmount')),
            invoiceStatus: formData.get('invoiceStatus'),
            id: Number(formData.get('invoiceId'))
        };

        try {
            const emailRegexPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (invoiceData.customerEmail.length < 8 || invoiceData.customerEmail.length > 254 || !emailRegexPattern.test(invoiceData.customerEmail)) {
                showEditInvoiceError('Customer Email must be a valid email address between 8 and 254 characters.');
                return;
            }
            const customerNameRegexPattern = /^[A-Za-z][A-Za-z'\- ]*[A-Za-z]$|^[A-Za-z]$/;
            if (invoiceData.customerName.length < 1 || invoiceData.customerName.length > 50 || !customerNameRegexPattern.test(invoiceData.customerName)) {
                showEditInvoiceError('Customer Name must be 1-50 characters long and can only include letters, spaces, apostrophes, and hyphens.');
                return;
            }
            if (invoiceData.invoiceDate.length == 0 || !isValidDate(invoiceData.invoiceDate)) {
                showEditInvoiceError('Invalid date entered for Invoice Date.');
                return;
            }
            if (invoiceData.dueDate.length == 0 || !isValidDate(invoiceData.dueDate)) {
                showEditInvoiceError('Invalid date entered for Due Date.');
                return;
            }
            if (!Number.isFinite(invoiceData.invoiceAmount) || invoiceData.invoiceAmount <= 0) {
                showEditInvoiceError('Invoice Amount must be greater than 0.');
                return;
            }
            if (event.target.elements.invoiceAmount.validity.stepMismatch) { // event.target is the create invoice form
                showEditInvoiceError('Invoice Amount must be a valid dollar amount with two decimal places max.');
                return;
            }
            if (invoiceData.invoiceStatus == null || invoiceData.invoiceStatus.length == 0) {
                showEditInvoiceError('Please select an Invoice Status value from the drop down.');
                return;
            }
            if (!Number.isFinite(invoiceData.id) || invoiceData.id <= 0) {
                showEditInvoiceError('Invalid invoice ID.');
            }
        } catch (error) {
            console.error('Error during validation of edit invoice data: ', error);
            showEditInvoiceError(DEFAULT_EDIT_INVOICE_FAIL_MSG);
            setIsEditingInvoice(false);
            return;
        }

        try {
            // Convert invoiceAmount to cents
            //invoiceData.invoiceAmount = Math.round(invoiceData.invoiceAmount * 100);

            const editInvoiceResponse = await api(`http://localhost:3001/api/invoices/${editingId}`, {method: 'PUT', body: {...invoiceData, invoiceAmount: Math.round(invoiceData.invoiceAmount*100)}});
            if (editInvoiceResponse) {
                setShowEditInvoiceSuccess(true);
                setShowEditInvoiceFail(false);
                await loadInvoices();
            } else {
                showEditInvoiceError(DEFAULT_EDIT_INVOICE_FAIL_MSG);
            }
        } catch (error) {
            console.error('Error editing invoice: ', error);
            showEditInvoiceError(DEFAULT_EDIT_INVOICE_FAIL_MSG);
        } finally {
            setIsEditingInvoice(false);
            setEditingId(null);
        }
    }

    async function handleDelete() {
        setShowDeleteModal(false);
        setIsDeletingInvoice(true);

        try {
            const deleteIdNum = Number(deleteId);
            if (!Number.isFinite(deleteIdNum) || deleteIdNum <= 0) {
                showEditInvoiceError('Invalid invoice ID.');
                return;
            }
        } catch (error) {
            console.error('Error during validation of delete invoice data: ', error);
            showEditInvoiceError(DEFAULT_DELETE_INVOICE_FAIL_MSG);
            return;
        } finally {
            setIsDeletingInvoice(false);
        }

        try {
            await api(`http://localhost:3001/api/invoices/${deleteId}`, { method: 'DELETE'});
            setShowDeleteInvoiceSuccess(true);
            setShowEditInvoiceFail(false);
            await loadInvoices();
        } catch (error) {
            console.error('Error deleting invoice:', error)
            showEditInvoiceError(DEFAULT_DELETE_INVOICE_FAIL_MSG);
        }
    }

    function enableEditing(id) {
        setEditingId(id);
        setEditingIdForSuccessMsg(id);
    }

    function disableEditing() {
        setEditingId(null);
        setEditingIdForSuccessMsg(null);
    }

    function confirmDelete(id) {
        setDeleteId(id);
        setShowDeleteModal(true)
    }

    function closeDeleteModal() {
        setShowDeleteModal(false);
    }

    function showEditInvoiceError(msg) {
        setEditInvoiceErrorMessage(msg);
        setShowEditInvoiceFail(true);
    }

    function isValidDate(dateString) {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(dateString))
            return false;

        const date = new Date(dateString);
        if (isNaN(date.getTime()))
            return false;

        const [year, month, day] = dateString.split('-').map(Number);
        return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    }

    // Calculate totals
    const unpaidTotal = invoices
        .filter(invoice => invoice.statusId === 1)
        .reduce((sum, invoice) => sum + invoice.invoiceAmount, 0);

    const paidTotal = invoices
        .filter(invoice => invoice.statusId === 2)
        .reduce((sum, invoice) => sum + invoice.invoiceAmount, 0);

    const chartData = {
        labels: ['Unpaid', 'Paid'],
        datasets: [
            {
                data: [unpaidTotal / 100, paidTotal / 100],
                backgroundColor: ['#dc3545', '#198754'],
                borderWidth: 1
            }
        ]
    };

    return (
        <Container className="py-5">
            <Row className="justify-content-center">
                <Col md={12} className="text-center">
                    {invoices.map(invoice => (
                    <Form key={invoice.id} id={'invoice-' + invoice.id + '-form'} onSubmit={handleSave}></Form>
                    ))}
                    {showEditInvoiceSuccess && (
                    <Alert variant="success" onClose={() => setShowEditInvoiceSuccess(false)} dismissible>
                        Invoice #{editingIdForSuccessMsg} successfully updated!
                    </Alert>
                    )}
                    {showDeleteInvoiceSuccess && (
                    <Alert variant="success" onClose={() => setShowDeleteInvoiceSuccess(false)} dismissible>
                        Invoice #{deleteId} successfully deleted!
                    </Alert>
                    )}
                    {showEditInvoiceFail && (
                    <Alert variant="danger" onClose={() => setShowEditInvoiceFail(false)} dismissible>
                        {editInvoiceErrorMessage}
                    </Alert>
                    )}
                    <Table striped hover>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Customer Name</th>
                                <th>Customer Email</th>
                                <th>Invoice Date</th>
                                <th>Due Date</th>
                                <th>Invoice Amount</th>
                                <th>Invoice Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map(invoice => {
                                const isEditing = editingId === invoice.id;
                                
                                return (
                                <tr key={invoice.id}>
                                    <td>{invoice.id}</td>
                                    <td>{isEditing ? <input type="text" id="customerName" name="customerName" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.customerName} required={true} /> : invoice.customerName}</td>
                                    <td>{isEditing ? <input type="email" id="customerEmail" name="customerEmail" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.customerEmail} required={true} /> : invoice.customerEmail}</td>
                                    <td>{isEditing ? <input type="date" id="invoiceDate" name="invoiceDate" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.invoiceDate} required={true} /> : invoice.invoiceDate}</td>
                                    <td>{isEditing ? <input type="date" id="dueDate" name="dueDate" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.dueDate} required={true} /> : invoice.dueDate}</td>
                                    <td>{isEditing ? <input type="number" id="invoiceAmount" name="invoiceAmount" form={'invoice-' + invoice.id + '-form'} defaultValue={(invoice.invoiceAmount/100).toFixed(2)} step="0.01" min="1" required={true} /> : '$' + (invoice.invoiceAmount/100).toFixed(2)}</td>
                                    <td>
                                        {isEditing ? 
                                        <select id="invoiceStatus" name="invoiceStatus" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.statusId} required={true}>
                                            <option value="" disabled>Choose one...</option>
                                            <option value="1">Unpaid</option>
                                            <option value="2">Paid</option>
                                        </select> :
                                        invoice.invoiceStatus
                                        }
                                    </td>
                                    <td>
                                        <input type="hidden" id="invoiceId" name="invoiceId" form={'invoice-' + invoice.id + '-form'} defaultValue={invoice.id} />
                                        {isEditing ? 
                                        (
                                        <button type="submit" form={'invoice-' + invoice.id + '-form'} style={{background: 'none',border: 'none',padding: 0,cursor: 'pointer'}} aria-label="Save" disabled={isEditingInvoice}>
                                            <Floppy className="text-success me-2" />
                                        </button>
                                        ) :
                                        (
                                        <Pencil className="text-primary me-2" style={{cursor: 'pointer'}} onClick={() => enableEditing(invoice.id)} />
                                        )}
                                        {isEditing ?
                                        (
                                        <XCircle className="text-danger" style={{cursor: 'pointer'}} onClick={() => disableEditing()} />
                                        ) :
                                        (
                                        <Trash className="text-danger" style={{cursor: 'pointer'}} onClick={() => confirmDelete(invoice.id)} disabled={isDeletingInvoice} />
                                        )}
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </Table>
                </Col>
            </Row>
            <Row>
                <Col md={5} className="text-end">
                    <p className="mb-1">
                        <strong>Outstanding (Unpaid):</strong> ${(unpaidTotal / 100).toFixed(2)}
                    </p>
                    <p className="mb-0">
                        <strong>Paid:</strong> ${(paidTotal / 100).toFixed(2)}
                    </p>
                </Col>
                <Col md={5}>
                    <Pie data={chartData} />
                </Col>
            </Row>
            <Row className="justify-content-center">
                <Col md={12} className="text-center">
                    <Modal show={showDeleteModal} onHide={closeDeleteModal}>
                        <Modal.Header closeButton>
                            <Modal.Title>Delete invoice?</Modal.Title>
                        </Modal.Header>
                        <Modal.Body>
                            Are you sure you want to delete this invoice?
                        </Modal.Body>
                        <Modal.Footer>
                            <Button variant="secondary" onClick={closeDeleteModal}>
                                Cancel
                            </Button>
                            <Button variant="primary" onClick={handleDelete}>
                                Continue
                            </Button>
                        </Modal.Footer>
                    </Modal>
                </Col>
            </Row>
        </Container>
    );
}

export default Invoices;