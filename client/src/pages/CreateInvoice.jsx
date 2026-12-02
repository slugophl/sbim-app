import { Container, Row, Col, Card, Form, Button, OverlayTrigger, Tooltip, Alert } from 'react-bootstrap';
import { useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';

function CreateInvoice() {
    const [showCreateInvoiceSuccess, setShowCreateInvoiceSuccess] = useState(false);
    const [showCreateInvoiceFail, setShowCreateInvoiceFail] = useState(false);
    const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
    const [showFileUploadFail, setShowFileUploadFail] = useState(false);
    const [newInvoiceId, setNewInvoiceId] = useState(null);

    const {user, isSignedIn} = useAuth();

    const DEFAULT_CREATE_INVOICE_FAIL_MSG = 'Failed to create invoice! Please try again.';
    const [createInvoiceErrorMessage, setCreateInvoiceErrorMessage] = useState(DEFAULT_CREATE_INVOICE_FAIL_MSG);

    async function handleCreateInvoiceSubmit(event) {
        event.preventDefault();
        setIsCreatingInvoice(true);

        const formData = new FormData(event.target);
        const invoiceData = {
            customerName: formData.get('customerName'),
            customerEmail: formData.get('customerEmail'),
            invoiceDate: formData.get('invoiceDate'),
            dueDate: formData.get('dueDate'),
            invoiceAmount: Number(formData.get('invoiceAmount')),
            invoiceStatus: formData.get('invoiceStatus')
        };

        try {
            const emailRegexPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (invoiceData.customerEmail.length < 8 || invoiceData.customerEmail.length > 254 || !emailRegexPattern.test(invoiceData.customerEmail)) {
                showCreateInvoiceError('Customer Email must be a valid email address between 8 and 254 characters.');
                return;
            }
            const customerNameRegexPattern = /^[A-Za-z][A-Za-z'\- ]*[A-Za-z]$|^[A-Za-z]$/;
            if (invoiceData.customerName.length < 1 || invoiceData.customerName.length > 50 || !customerNameRegexPattern.test(invoiceData.customerName)) {
                showCreateInvoiceError('Customer Name must be 1-50 characters long and can only include letters, spaces, apostrophes, and hyphens.');
                return;
            }
            if (invoiceData.invoiceDate.length == 0 || !isValidDate(invoiceData.invoiceDate)) {
                showCreateInvoiceError('Invalid date entered for Invoice Date.');
                return;
            }
            if (invoiceData.dueDate.length == 0 || !isValidDate(invoiceData.dueDate)) {
                showCreateInvoiceError('Invalid date entered for Due Date.');
                return;
            }
            if (!Number.isFinite(invoiceData.invoiceAmount) || invoiceData.invoiceAmount <= 0) {
                showCreateInvoiceError('Invoice Amount must be greater than 0.');
                return;
            }
            if (event.target.elements.invoiceAmount.validity.stepMismatch) { // event.target is the create invoice form
                showCreateInvoiceError('Invoice Amount must be a valid dollar amount with two decimal places max.');
                return;
            }
            if (invoiceData.invoiceStatus == null || invoiceData.invoiceStatus.length == 0) {
                showCreateInvoiceError('Please select an Invoice Status value from the drop down.');
                return;
            }
        } catch (error) {
            console.error('Error during validation of create invoice data: ', error);
            showCreateInvoiceError(DEFAULT_CREATE_INVOICE_FAIL_MSG);
            return;
        } finally {
            setIsCreatingInvoice(false);
        }

        try {
            // Convert invoiceAmount to cents
            //invoiceData.invoiceAmount = Math.round(invoiceData.invoiceAmount * 100);

            const createInvoiceResponse = await api('http://localhost:3001/api/invoices', {method: 'POST', body: {...invoiceData, invoiceAmount: Math.round(invoiceData.invoiceAmount*100)}});
            if (createInvoiceResponse) {
                setNewInvoiceId(createInvoiceResponse.id);
                setShowCreateInvoiceSuccess(true);
                setShowCreateInvoiceFail(false);
                event.target.elements.customerName.value = '';
                event.target.elements.customerEmail.value = '';
                event.target.elements.invoiceDate.value = '';
                event.target.elements.dueDate.value = '';
                event.target.elements.invoiceAmount.value = '';
                event.target.elements.invoiceStatus.value = '';
            } else {
                setShowCreateInvoiceFail(true);
            }
        } catch (error) {
            console.error('Error creating invoice: ', error);
            setShowCreateInvoiceFail(true);
        } finally {
            setIsCreatingInvoice(false);
        }
    }

    function showCreateInvoiceError(msg) {
        setCreateInvoiceErrorMessage(msg);
        setShowCreateInvoiceFail(true);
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

    async function handleFileChange(event) {
        const file = event.target.files[0];
        const maxSize = 10 * 1024 * 1024; // 10 MB

        if (file && file.size > maxSize) {
            setShowFileUploadFail(true);
            event.target.value = '';
            return;
        }

        setShowFileUploadFail(false);
        // TODO: 
        // - MAKE API CALL TO EXTRACT DATA ELEMENTS FROM FILE.
        // - ADD LOADING... ANIMATION
    }

    return (
        <Container className="py-5">
            <Row className="justify-content-center g4">
                <Col md={5} lg={4} style={{display: 'none'}}>
                    <Card className="h-100">
                        <Card.Header>Upload</Card.Header>
                        <Card.Body>
                            {showFileUploadFail && (
                                <Alert variant="danger" onClose={() => setShowFileUploadFail(false)} dismissible>
                                    File size must be less than 10 MB.
                                </Alert>
                            )}
                            <Form.Group className="mb-3">
                                <Form.Label className="fw-bold" htmlFor="invoiceFile">Upload Invoice Document</Form.Label>
                                <p className="small text-body-secondary">Accepted formats: .jpg, .png, .pdf<br />Max size: 10MB</p>
                                <Form.Control type="file" id="invoiceFile" name="invoiceFile" accept="image/*,.pdf" onChange={handleFileChange} />
                            </Form.Group>
                            <p className="small text-body-secondary">Once you upload the file, the data elements will be extracted and populated in the fields to the right.</p>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={5} lg={4}>
                    <Card className="h-100">
                        <Card.Header>Enter Invoice Data</Card.Header>
                        <Card.Body>
                            {showCreateInvoiceSuccess && (
                                <Alert variant="success" onClose={() => setShowCreateInvoiceSuccess(false)} dismissible>
                                    Invoice #{newInvoiceId} successfully created! <a href="/invoices">Click here</a> to manage your invoices.
                                </Alert>
                            )}
                            {showCreateInvoiceFail && (
                                <Alert variant="danger" onClose={() => setShowCreateInvoiceFail(false)} dismissible>
                                    {createInvoiceErrorMessage}
                                </Alert>
                            )}
                            <Form id="createInvoiceForm" onSubmit={handleCreateInvoiceSubmit}>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="customerName">Customer Name *</Form.Label>
                                    <OverlayTrigger placement='top' overlay={<Tooltip>Customer Name must be between 1 and 50 characters.</Tooltip>}>
                                        <Form.Control type="text" id="customerName" name="customerName" required={false} />
                                    </OverlayTrigger>
                                </div>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="customerEmail">Customer Email *</Form.Label>
                                    <OverlayTrigger placement='top' overlay={<Tooltip>Customer Email must be a valid email address between 8 and 254 characters.</Tooltip>}>
                                        <Form.Control type="text" id="customerEmail" name="customerEmail" required={true} />
                                    </OverlayTrigger>
                                </div>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="invoiceDate">Invoice Date *</Form.Label>
                                    <Form.Control type="date" id="invoiceDate" name="invoiceDate" required={true} />
                                </div>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="dueDate">Due Date *</Form.Label>
                                    <Form.Control type="date" id="dueDate" name="dueDate" required={true} />
                                </div>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="invoiceAmount">Invoice Amount *</Form.Label>
                                    <OverlayTrigger placement='top' overlay={<Tooltip>Invoice Amount must be a valid dollar amount greater than zero with two decimal places max.</Tooltip>}>
                                    <Form.Control type="number" id="invoiceAmount" name="invoiceAmount" step="0.01" min="1" required={true} />
                                    </OverlayTrigger>
                                </div>
                                <div className="form-field mb-3">
                                    <Form.Label className="fw-bold" htmlFor="invoiceStatus">Status *</Form.Label>
                                    <Form.Select id="invoiceStatus" name="invoiceStatus" defaultValue="" required={true}>
                                        <option value="" disabled>Choose one...</option>
                                        <option value="1">Unpaid</option>
                                        <option value="2">Paid</option>
                                    </Form.Select>
                                </div>
                                <div className="form-field">
                                    <div className="d-flex justify-content-end">
                                        <Button type="submit" id="createInvoiceSubmit" variant="primary" disabled={isCreatingInvoice}>
                                            Create Invoice
                                        </Button>
                                    </div>
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    );
}

export default CreateInvoice;