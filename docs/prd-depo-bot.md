# Product Requirements Document: DepoBot - Email-Driven Deposition Scheduling Platform

## Introduction/Overview

DepoBot is an email-driven platform designed to automate the process of scheduling legal depositions for law firms. The system leverages the Gemini AI API, Gmail API, and n8n workflow automation to facilitate seamless coordination between multiple law firms without requiring any web interface.

**Problem Statement:** Law firms currently face significant challenges with deposition scheduling, including time-consuming manual coordination, tracking multiple responses from different parties, maintaining comprehensive records, and following up with non-responsive participants. These challenges lead to scheduling inefficiencies, missed communications, and unnecessary administrative burden.

**Goal:** Automate the deposition scheduling process through an email-based system that manages the entire workflow from initial request to final confirmation, reducing coordination time, minimizing manual interventions, and ensuring all participants reach consensus on scheduling.

## Goals

1. **Streamline Deposition Scheduling:** Reduce the time and effort required to schedule depositions by 70%
2. **Eliminate Manual Tracking:** Automate the process of tracking responses from all participating law firms
3. **Ensure Complete Consensus:** Facilitate clear agreement from all parties on deposition dates
4. **Maintain Comprehensive Records:** Create a complete audit trail of all communications and agreements
5. **Reduce Administrative Overhead:** Minimize the need for legal assistants to manage scheduling logistics
6. **Scale Operations:** Handle up to 10 depositions per day efficiently without manual intervention
7. **Ensure Timely Responses:** Automatically follow up with non-responsive parties to keep the process moving

## User Personas

### 1. Legal Assistant (Initiating Firm)
- **Background:** Administrative professional who initiates deposition requests on behalf of attorneys
- **Goals:** Efficiently schedule depositions with minimal back-and-forth communication
- **Pain Points:** Manual tracking of responses, sending follow-up emails, coordinating multiple parties
- **Responsibilities:** Sending initial deposition requests, confirming final arrangements

### 2. Legal Assistant (Participating Firm)
- **Background:** Administrative professional who responds to deposition requests
- **Goals:** Efficiently respond to scheduling requests and stay informed about the scheduling status
- **Pain Points:** Keeping track of proposed dates, understanding current status of scheduling process
- **Responsibilities:** Responding to deposition requests with available dates

### 3. Attorney
- **Background:** Legal professional who needs to attend the deposition
- **Goals:** Ensure depositions are scheduled without conflicts, receive clear confirmation
- **Pain Points:** Calendar conflicts, unclear scheduling status
- **Responsibilities:** Providing availability to legal assistants, attending depositions

### 4. System Administrator
- **Background:** Technical professional responsible for maintaining the DepoBot system
- **Goals:** Ensure system operates correctly, monitor performance, troubleshoot issues
- **Pain Points:** Identifying system errors, ensuring data integrity
- **Responsibilities:** System maintenance, addressing technical issues, adding approved domains

## User Stories

1. **As a legal assistant** at an initiating firm, I want to send a single email to schedule a deposition so that I don't have to coordinate individually with each participating firm.

2. **As a legal assistant** at a participating firm, I want to receive clear information about proposed deposition dates so that I can efficiently respond with our availability.

3. **As an attorney**, I want to receive confirmation emails with final deposition details so that I can ensure I'm available and prepared.

4. **As a legal assistant**, I want the system to automatically follow up with non-responsive firms so that I don't have to manually track and send reminder emails.

5. **As a legal assistant** at an initiating firm, I want to be able to cancel a deposition request if necessary so that all parties are promptly notified.

6. **As a system administrator**, I want to add approved law firm domains to the system so that only authorized firms can use the service.

7. **As a legal assistant**, I want to receive summary emails after each response so that I can easily track the current status of the scheduling process.

## Functional Requirements: Automated Deposition Coordination (ADC) Process

### 1. Deposition Request Initiation
1.1. The system must accept initial deposition scheduling requests via email from pre-approved law firm domains
1.2. The system must validate that the initial email contains three required elements:
- Case name (e.g., "Smith v. Johnson")
- Deponent's name
- Suggested date range (in textual format, e.g., "end of the month", "last week of August")
  1.3. The system must send an error response if any required information is missing
  1.4. The system must identify the sender's law firm as the "Initiating Firm"
  1.5. The system must generate a unique identifier for each deposition request for tracking purposes

### 2. Participant Identification
2.1. The system must extract all email addresses from the To: and CC: fields of the initial email
2.2. The system must categorize email recipients by their domain names to identify participating law firms
2.3. The system must distinguish between the "Initiating Firm" (sender) and "Participating Firms" (recipients)
2.4. The system must maintain a record of all participants throughout the scheduling process
2.5. The system must verify that the sender's domain is in the pre-approved law firm database
2.6. The system must accept any recipient domains without verification, as only the initiating firm needs to be approved

### 3. The Scheduling Ledger
3.1. The system must create and maintain a comprehensive audit trail ("Scheduling Ledger") for each deposition request
3.2. The Scheduling Ledger must record:
- All incoming and outgoing emails with timestamps
- All proposed dates and times
- All agreements and rejections from each firm
- All system actions (e.g., reminder emails sent)
  3.3. The system must preserve the Scheduling Ledger for a minimum of 7 years
  3.4. The system must be able to reproduce the entire scheduling history on demand
  3.5. The system must update the Scheduling Ledger in real-time as new communications occur

### 4. Progress Synthesis & Update
4.1. The system must automatically generate a summary email after receiving each response from any participating firm
4.2. The summary email must be sent to all participants (all email addresses in the original To: and CC: fields)
4.3. The summary email must clearly indicate:
- The current status of all proposed dates
- Which firms have agreed to which dates
- Which firms have yet to respond
- Next steps required to complete the scheduling process
  4.4. The system must format the summary email in a clear, professional manner appropriate for legal communications
  4.5. The system must include the case name and deponent name in the subject line of all summary emails

### 5. Automated Follow-Up (Nudging)
5.1. The system must automatically identify firms that have not responded within 48 hours
5.2. The system must send reminder emails to non-responsive firms
5.3. The system must escalate with a second reminder if no response is received within 72 hours
5.4. The system must maintain a professional tone in all reminder emails
5.5. The system must include the original scheduling information and current status in all reminder emails
5.6. The system must notify the Initiating Firm if no response is received after two reminders
5.7. The system must continue sending reminders without a maximum limit, until a response is received or the Initiating Firm cancels the request

### 6. Action Permissions
6.1. The system must only allow the Initiating Firm to cancel the entire deposition request
6.2. The system must process cancellation requests received from the Initiating Firm's domain
6.3. The system must notify all participants if a deposition is cancelled
6.4. The system must allow Participating Firms only to propose new dates, not cancel the deposition
6.5. The system must validate that any new date proposals come from email addresses included in the original communication
6.6. The system must update the Scheduling Ledger to reflect all proposals, agreements, and cancellations

### 7. Final Agreement Confirmation
7.1. The system must detect when all firms have explicitly agreed to a specific date
7.2. The system must generate and send a final confirmation email to all participants once consensus is reached
7.3. The final confirmation email must:
- State the agreed-upon date and time
- List all participating firms
- Include case information and deponent details
- Instruct the Initiating Firm to send the official Notice of Deposition
- Mention that a vCard and iCal file should be included in the official notice (but not create these files itself)
  7.4. The system must mark the scheduling process as "Confirmed" in the Scheduling Ledger
  7.5. The system must include all original participants in the final confirmation email

### 8. Case Archival
8.1. The system must track the scheduled deposition date
8.2. The system must automatically mark cases as "Archived" once the scheduled deposition date has passed
8.3. The system must maintain all records for archived cases in accordance with the 7-year retention policy
8.4. The system must allow for retrieval of archived case information if needed
8.5. The system must include timestamp information for when a case was archived

## Non-Functional Requirements

### 1. Performance
1.1. The system must process incoming emails within 5 minutes of receipt
1.2. The system must handle up to 10 deposition requests per day
1.3. The system must support concurrent processing of multiple deposition requests
1.4. The system must maintain response times under load conditions

### 2. Reliability
2.1. The system must achieve 99.5% uptime
2.2. The system must implement error handling for all API integrations
2.3. The system must retry failed operations at least 3 times before generating an error
2.4. The system must recover from service interruptions without data loss
2.5. The system must include monitoring for critical system components

### 3. Email Parsing
3.1. The system must utilize Gemini AI API for intelligent email parsing
3.2. The system must accurately extract case names, deponent names, and date ranges from free-form text
3.3. The system must handle various date formats and expressions (e.g., "next week," "end of the month")
3.4. The system must identify and process responses indicating agreement or alternative proposals
3.5. The system must detect and handle ambiguous responses by requesting clarification

### 4. Data Storage
4.1. The system must securely store all Scheduling Ledger data
4.2. The system must maintain a database of approved law firm domains for initiating requests
4.3. The system must implement appropriate backup procedures for all data
4.4. The system must ensure data integrity throughout the scheduling process

### 5. Integration
5.1. The system must integrate with Gmail API for sending and receiving emails
5.2. The system must integrate with Gemini AI API for natural language processing
5.3. The system must utilize n8n for workflow automation
5.4. The system must handle API rate limits and quotas appropriately

### 6. Support
6.1. The system must include an email-based support channel for user issues
6.2. The system must maintain logs for troubleshooting purposes
6.3. The system must generate alerts for critical system errors
6.4. The system must provide documentation for system administrators

### 7. Time Zone Handling
7.1. The system must assume all participants are in the same time zone
7.2. The system must use a consistent time format in all communications

## Technical Considerations

### Email Processing Architecture
- **Trigger:** Regular polling of Gmail API to check for new emails
- **Processing:** Use of Gemini AI for natural language understanding and intent recognition
- **Workflow:** n8n workflows for orchestrating the entire ADC process
- **Storage:** Persistent storage for the Scheduling Ledger and approved domains database

### API Integrations
- **Gmail API:** OAuth 2.0 authentication with appropriate scopes for reading and sending emails
- **Gemini AI API:** API key authentication for natural language processing capabilities
- **n8n:** Configuration for workflow automation and integration between components

### Data Models
1. **Deposition Request**
    - Unique identifier
    - Case name
    - Deponent name
    - Date range (original text)
    - Interpreted date range (system's understanding)
    - Status (Active, Confirmed, Archived, Cancelled)
    - Created timestamp

2. **Participant**
    - Email address
    - Domain (law firm)
    - Role (Initiating, Participating)
    - Responses history

3. **Scheduling Ledger**
    - All communications (incoming and outgoing)
    - All proposed dates
    - All agreements and rejections
    - System actions

4. **Approved Domains**
    - Domain name
    - Added date
    - Status (Active, Inactive)

### Conflict Resolution
- The system must escalate unresolvable scheduling conflicts to the Initiating Firm for manual intervention
- The system must provide clear information about the conflict to help the Initiating Firm resolve it
- The system must resume automated processing once the Initiating Firm provides resolution guidance

## Non-Goals (Out of Scope)

1. **Web Interface:** The system will not include a web interface in the initial release
2. **Calendar Integration:** The system will not directly integrate with calendar systems
3. **Document Generation:** The system will not generate official legal documents
4. **Multi-language Support:** The system will operate in English only
5. **Authentication System:** The system will rely solely on email domain verification for the Initiating Firm
6. **Billing Integration:** The system will not include billing or payment functionality
7. **Custom Templates:** The system will not support customizable email templates
8. **Direct Integration with Legal Case Management Systems:** The system will function independently
9. **Prioritization System:** The system will not provide mechanisms to prioritize certain deposition requests over others

## Success Metrics

1. **Scheduling Efficiency:** Reduce average deposition scheduling time from initial request to final confirmation by 70%
2. **Volume Handling:** Successfully process 10 deposition requests per day
3. **Response Rate:** Achieve 95% response rate from participating firms within 72 hours
4. **Automation Rate:** Complete 85% of scheduling processes without manual intervention
5. **Accuracy:** Maintain 99% accuracy in date understanding and consensus detection
6. **User Satisfaction:** Achieve 90% satisfaction rate among legal assistants using the system
7. **Error Rate:** Keep system errors below 3% of total scheduling attempts
8. **Follow-up Effectiveness:** Reduce non-responsive participants by 80% through automated reminders

---

**Document Version:** 1.0  
**Created Date:** 2025-08-19  
**Target Implementation:** Email-driven system using Gemini AI API, Gmail API, and n8n workflow automation