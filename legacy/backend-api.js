// Backend Simulation for Jan Seva Kendra
// This file simulates backend functionality for demo purposes

class PANCardBackendAPI {
    constructor() {
        this.baseURL = 'https://api.jansevakendra.com'; // Simulated API URL
        this.apiKey = 'JSK_API_KEY_2025'; // Simulated API key
    }

    // Generate unique application numbers
    generateApplicationNumber() {
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 10000);
        const applicationId = `PAN${timestamp.toString().slice(-6)}${random.toString().padStart(4, '0')}`;
        const referenceNumber = `REF${timestamp.toString().slice(-8)}`;
        
        return { applicationId, referenceNumber };
    }

    // Simulate PAN Card application submission
    async submitPANApplication(formData) {
        console.log('🔄 Starting PAN application submission...');
        console.log('📝 Form data received:', formData);

        try {
            // Simulate network delay
            await this.simulateNetworkDelay(2000);

            // Validate form data
            const validation = this.validatePANApplication(formData);
            if (!validation.isValid) {
                throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
            }

            // Generate application numbers
            const { applicationId, referenceNumber } = this.generateApplicationNumber();

            // Simulate backend processing
            const applicationData = {
                ...formData,
                applicationId,
                referenceNumber,
                submissionDate: new Date().toISOString(),
                status: 'Submitted',
                processingFee: this.calculateProcessingFee(formData),
                estimatedCompletionDate: this.calculateCompletionDate(),
                documents: this.processDocuments(formData),
                apiResponse: {
                    success: true,
                    message: 'Application submitted successfully',
                    timestamp: new Date().toISOString()
                }
            };

            // Save to "database" (localStorage for demo)
            await this.saveToDatabase(applicationData);

            // Send confirmation email (simulated)
            await this.sendConfirmationEmail(applicationData);

            // Update application status
            await this.updateApplicationStatus(applicationId, 'Processing');

            console.log('✅ Application submitted successfully!');
            console.log('📧 Confirmation email sent');
            console.log('💾 Data saved to database');

            return {
                success: true,
                applicationId,
                referenceNumber,
                message: 'Application submitted successfully',
                estimatedProcessingTime: '15-20 working days'
            };

        } catch (error) {
            console.error('❌ Backend error:', error.message);
            throw new Error(`Backend processing failed: ${error.message}`);
        }
    }

    // Validate PAN application data
    validatePANApplication(formData) {
        const errors = [];
        const required = ['firstName', 'lastName', 'dateOfBirth', 'gender', 'fatherName', 'email', 'mobile'];

        // Check required fields
        required.forEach(field => {
            if (!formData[field] || formData[field].trim() === '') {
                errors.push(`${field} is required`);
            }
        });

        // Validate email format
        if (formData.email && !this.isValidEmail(formData.email)) {
            errors.push('Invalid email format');
        }

        // Validate mobile number
        if (formData.mobile && !this.isValidMobile(formData.mobile)) {
            errors.push('Invalid mobile number format');
        }

        // Validate Aadhaar number if provided
        if (formData.aadhaarNumber && !this.isValidAadhaar(formData.aadhaarNumber)) {
            errors.push('Invalid Aadhaar number format');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    // Calculate processing fee
    calculateProcessingFee(formData) {
        const baseFee = 93; // Government fee
        const serviceFee = 50; // Service charge
        let totalFee = baseFee + serviceFee;

        // Add correction fee if applicable
        if (formData.correctionType) {
            totalFee = 143; // Correction fee
        }

        return {
            governmentFee: baseFee,
            serviceFee: serviceFee,
            totalFee: totalFee,
            currency: 'INR'
        };
    }

    // Calculate estimated completion date
    calculateCompletionDate() {
        const today = new Date();
        const workingDays = 20; // 15-20 working days
        let addedDays = 0;
        let currentDate = new Date(today);

        while (addedDays < workingDays) {
            currentDate.setDate(currentDate.getDate() + 1);
            
            // Skip weekends (Saturday = 6, Sunday = 0)
            if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
                addedDays++;
            }
        }

        return currentDate.toISOString();
    }

    // Process uploaded documents
    processDocuments(formData) {
        const documents = [];
        
        if (formData.identityFile) {
            documents.push({
                type: 'identity_proof',
                fileName: formData.identityFile.name || 'identity_document',
                status: 'uploaded',
                verified: false
            });
        }

        if (formData.addressFile) {
            documents.push({
                type: 'address_proof',
                fileName: formData.addressFile.name || 'address_document',
                status: 'uploaded',
                verified: false
            });
        }

        if (formData.dobFile) {
            documents.push({
                type: 'dob_proof',
                fileName: formData.dobFile.name || 'dob_document',
                status: 'uploaded',
                verified: false
            });
        }

        return documents;
    }

    // Save to simulated database
    async saveToDatabase(applicationData) {
        console.log('💾 Saving to database...');
        
        // Simulate database save delay
        await this.simulateNetworkDelay(500);

        // Save to localStorage (simulating database)
        const key = `pan_application_${applicationData.applicationId}`;
        localStorage.setItem(key, JSON.stringify(applicationData));

        // Also save to applications list
        const applications = this.getAllApplications();
        applications.push({
            applicationId: applicationData.applicationId,
            applicantName: `${applicationData.firstName} ${applicationData.lastName}`,
            submissionDate: applicationData.submissionDate,
            status: applicationData.status,
            type: 'PAN_CARD'
        });
        localStorage.setItem('all_applications', JSON.stringify(applications));

        console.log('✅ Data saved successfully');
    }

    // Send confirmation email (simulated)
    async sendConfirmationEmail(applicationData) {
        console.log('📧 Sending confirmation email...');
        
        await this.simulateNetworkDelay(1000);

        const emailContent = {
            to: applicationData.email,
            subject: `PAN Card Application Confirmation - ${applicationData.applicationId}`,
            body: `
                Dear ${applicationData.firstName},
                
                Your PAN card application has been successfully submitted.
                
                Application Details:
                - Application ID: ${applicationData.applicationId}
                - Reference Number: ${applicationData.referenceNumber}
                - Submission Date: ${new Date(applicationData.submissionDate).toLocaleDateString()}
                - Processing Time: 15-20 working days
                
                You can track your application status using the reference number.
                
                Thank you for choosing Jan Seva Kendra!
            `
        };

        console.log('📧 Email sent:', emailContent);
        return emailContent;
    }

    // Update application status
    async updateApplicationStatus(applicationId, status) {
        console.log(`🔄 Updating application ${applicationId} status to: ${status}`);
        
        const application = this.getApplication(applicationId);
        if (application) {
            application.status = status;
            application.lastUpdated = new Date().toISOString();
            localStorage.setItem(`pan_application_${applicationId}`, JSON.stringify(application));
        }
    }

    // Get application by ID
    getApplication(applicationId) {
        const data = localStorage.getItem(`pan_application_${applicationId}`);
        return data ? JSON.parse(data) : null;
    }

    // Get all applications
    getAllApplications() {
        const data = localStorage.getItem('all_applications');
        return data ? JSON.parse(data) : [];
    }

    // Track application status
    async trackApplication(referenceNumber) {
        console.log(`🔍 Tracking application: ${referenceNumber}`);
        
        await this.simulateNetworkDelay(1000);

        const applications = this.getAllApplications();
        const application = applications.find(app => 
            app.applicationId.includes(referenceNumber.replace('REF', ''))
        );

        if (!application) {
            throw new Error('Application not found');
        }

        const fullApplication = this.getApplication(application.applicationId);
        
        return {
            found: true,
            status: fullApplication.status,
            submissionDate: fullApplication.submissionDate,
            estimatedCompletion: fullApplication.estimatedCompletionDate,
            applicantName: fullApplication.firstName + ' ' + fullApplication.lastName
        };
    }

    // Utility functions
    async simulateNetworkDelay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    isValidMobile(mobile) {
        const mobileRegex = /^[0-9]{10}$/;
        return mobileRegex.test(mobile);
    }

    isValidAadhaar(aadhaar) {
        const aadhaarRegex = /^[0-9]{12}$/;
        return aadhaarRegex.test(aadhaar);
    }

    // Export application data (for admin)
    exportApplicationData(applicationId) {
        const application = this.getApplication(applicationId);
        if (!application) {
            throw new Error('Application not found');
        }

        const exportData = {
            ...application,
            exportDate: new Date().toISOString(),
            exportedBy: 'system'
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `pan_application_${applicationId}_export.json`;
        link.click();
        
        URL.revokeObjectURL(url);
    }

    // Get system statistics
    getSystemStats() {
        const applications = this.getAllApplications();
        
        return {
            totalApplications: applications.length,
            submittedToday: applications.filter(app => {
                const today = new Date().toDateString();
                const appDate = new Date(app.submissionDate).toDateString();
                return today === appDate;
            }).length,
            statusBreakdown: applications.reduce((acc, app) => {
                acc[app.status] = (acc[app.status] || 0) + 1;
                return acc;
            }, {}),
            lastUpdated: new Date().toISOString()
        };
    }
}

// Create global instance
const panBackendAPI = new PANCardBackendAPI();

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PANCardBackendAPI;
}

// Console welcome message
console.log('🚀 Jan Seva Kendra Backend API initialized');
console.log('📊 System Stats:', panBackendAPI.getSystemStats());

// Example usage:
/*
// Submit a PAN application
const formData = {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    mobile: '9876543210',
    // ... other form fields
};

panBackendAPI.submitPANApplication(formData)
    .then(result => {
        console.log('Application submitted:', result);
    })
    .catch(error => {
        console.error('Submission failed:', error);
    });

// Track an application
panBackendAPI.trackApplication('REF12345678')
    .then(status => {
        console.log('Application status:', status);
    })
    .catch(error => {
        console.error('Tracking failed:', error);
    });
*/
