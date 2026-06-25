-- ============================================================================
-- PostgreSQL Database Schema for QuantForge Credit Scoring Platform
-- ============================================================================
-- Production-grade schema with comprehensive auditing, constraints, and indexing
-- Database: quantforge_prod
-- Version: 2.0
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gin;

-- ============================================================================
-- USERS TABLE
-- ============================================================================
-- Central user management for borrowers and lenders
-- Supports role-based access control (RBAC)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('borrower', 'lender', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

-- ============================================================================
-- BORROWERS TABLE
-- ============================================================================
-- Borrower profile and financial information
-- Linked to users table via user_id

CREATE TABLE IF NOT EXISTS borrowers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  
  -- Personal Information
  age INTEGER CHECK (age BETWEEN 18 AND 90),
  gender TEXT CHECK (gender IN ('Male', 'Female', 'Other')),
  
  -- Business Information
  business_type TEXT NOT NULL,
  business_age NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (business_age >= 0),
  
  -- Financial Information
  monthly_income NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_income >= 0),
  monthly_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_expenses >= 0),
  savings NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (savings >= 0),
  upi_transactions INTEGER NOT NULL DEFAULT 0 CHECK (upi_transactions >= 0),
  
  -- Location Information
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  pincode TEXT NOT NULL,
  
  -- Profile Metadata
  profile_complete BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_verified_at TIMESTAMPTZ,
  
  -- Audit Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_borrowers_user_id ON borrowers(user_id);
CREATE INDEX IF NOT EXISTS idx_borrowers_state_district ON borrowers(state, district);
CREATE INDEX IF NOT EXISTS idx_borrowers_created_at ON borrowers(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_borrowers_kyc_verified ON borrowers(kyc_verified);

-- ============================================================================
-- LENDERS TABLE
-- ============================================================================
-- Lender profile and portfolio information
-- Linked to users table via user_id

CREATE TABLE IF NOT EXISTS lenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  
  -- Company Information
  company_name TEXT NOT NULL,
  company_registration_number TEXT,
  
  -- Verification Status
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  
  -- Portfolio Configuration
  max_portfolio_size INTEGER NOT NULL DEFAULT 1000,
  default_interest_rate NUMERIC(6, 2),
  
  -- Audit Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_lenders_user_id ON lenders(user_id);
CREATE INDEX IF NOT EXISTS idx_lenders_verified ON lenders(verified);

-- ============================================================================
-- ASSESSMENTS TABLE
-- ============================================================================
-- Credit assessment records with SHAP explainability
-- Links borrower to AI model output

CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  borrower_id UUID NOT NULL REFERENCES borrowers(id) ON DELETE CASCADE,
  
  -- Scoring Output
  trust_score INTEGER NOT NULL CHECK (trust_score BETWEEN 300 AND 900),
  risk_category TEXT NOT NULL CHECK (risk_category IN ('Low Risk', 'Medium Risk', 'High Risk')),
  approval_probability NUMERIC(6, 4) NOT NULL CHECK (approval_probability BETWEEN 0 AND 1),
  default_probability NUMERIC(6, 4) DEFAULT 0 CHECK (default_probability BETWEEN 0 AND 1),
  
  -- Recommendation
  recommendation TEXT NOT NULL,
  
  -- SHAP Explainability (JSON)
  positive_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  negative_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  feature_importance JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Regional Risk Data
  regional_risk JSONB NOT NULL DEFAULT '{}'::jsonb,
  
  -- Model Metadata
  model_version TEXT NOT NULL DEFAULT '1.0',
  model_accuracy NUMERIC(6, 4),
  
  -- Status
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'manual_review')),
  
  -- Audit Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_assessments_borrower ON assessments(borrower_id);
CREATE INDEX IF NOT EXISTS idx_assessments_risk ON assessments(risk_category);
CREATE INDEX IF NOT EXISTS idx_assessments_score ON assessments(trust_score DESC);
CREATE INDEX IF NOT EXISTS idx_assessments_created_at ON assessments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assessments_status ON assessments(status);
CREATE INDEX IF NOT EXISTS idx_assessments_borrower_created ON assessments(borrower_id, created_at DESC);

-- ============================================================================
-- RECOMMENDATIONS TABLE
-- ============================================================================
-- Loan recommendations based on assessment
-- One recommendation per assessment

CREATE TABLE IF NOT EXISTS recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL UNIQUE REFERENCES assessments(id) ON DELETE CASCADE,
  
  -- Loan Terms
  loan_amount NUMERIC(14, 2) NOT NULL CHECK (loan_amount >= 50000),
  interest_rate NUMERIC(6, 2) NOT NULL CHECK (interest_rate BETWEEN 5 AND 30),
  tenure INTEGER NOT NULL CHECK (tenure BETWEEN 6 AND 60),
  monthly_emi NUMERIC(14, 2) NOT NULL,
  
  -- Explanation
  rationale TEXT,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  
  -- Audit Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_recommendations_assessment ON recommendations(assessment_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_status ON recommendations(status);
CREATE INDEX IF NOT EXISTS idx_recommendations_approved_by ON recommendations(approved_by);

-- ============================================================================
-- LOAN_APPLICATIONS TABLE
-- ============================================================================
-- Track loan application pipeline (optional, for future use)

CREATE TABLE IF NOT EXISTS loan_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL UNIQUE REFERENCES assessments(id) ON DELETE CASCADE,
  recommendation_id UUID UNIQUE REFERENCES recommendations(id) ON DELETE SET NULL,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'approved', 'rejected', 'disbursed', 'defaulted')),
  
  -- Disbursement Info
  disbursed_amount NUMERIC(14, 2),
  disbursement_date TIMESTAMPTZ,
  
  -- Audit
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loan_applications_status ON loan_applications(status);
CREATE INDEX IF NOT EXISTS idx_loan_applications_assessment ON loan_applications(assessment_id);

-- ============================================================================
-- AUDIT_LOG TABLE
-- ============================================================================
-- Complete audit trail for compliance and debugging

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  -- Action Details
  action TEXT NOT NULL, -- e.g., 'assessment_created', 'recommendation_approved'
  entity_type TEXT NOT NULL, -- e.g., 'assessment', 'recommendation'
  entity_id UUID NOT NULL,
  
  -- Changes
  old_values JSONB,
  new_values JSONB,
  
  -- Metadata
  ip_address TEXT,
  user_agent TEXT,
  request_id TEXT,
  
  -- Timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_user_id ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);

-- ============================================================================
-- REPAYMENT_SCHEDULE TABLE
-- ============================================================================
-- Track loan repayment schedule and payments (for future disbursement module)

CREATE TABLE IF NOT EXISTS repayment_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_application_id UUID NOT NULL REFERENCES loan_applications(id) ON DELETE CASCADE,
  
  -- Payment Details
  month_number INTEGER NOT NULL CHECK (month_number >= 1),
  due_date DATE NOT NULL,
  principal_amount NUMERIC(14, 2) NOT NULL,
  interest_amount NUMERIC(14, 2) NOT NULL,
  total_amount NUMERIC(14, 2) NOT NULL,
  
  -- Payment Status
  paid BOOLEAN NOT NULL DEFAULT FALSE,
  paid_on TIMESTAMPTZ,
  paid_amount NUMERIC(14, 2),
  
  -- Late Payment
  is_overdue BOOLEAN NOT NULL DEFAULT FALSE,
  overdue_days INTEGER DEFAULT 0,
  
  CONSTRAINT unique_loan_month UNIQUE (loan_application_id, month_number)
);

CREATE INDEX IF NOT EXISTS idx_repayment_due_date ON repayment_schedule(due_date);
CREATE INDEX IF NOT EXISTS idx_repayment_status ON repayment_schedule(paid);

-- ============================================================================
-- REGIONAL_DATA TABLE
-- ============================================================================
-- Regional risk factors and weather data (for demo/future enhancement)

CREATE TABLE IF NOT EXISTS regional_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  
  -- Risk Metrics
  weather_risk_score NUMERIC(5, 2) DEFAULT 50,
  economic_health_score NUMERIC(5, 2) DEFAULT 50,
  agricultural_risk_score NUMERIC(5, 2) DEFAULT 50,
  
  -- Data
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_region UNIQUE (state, district)
);

CREATE INDEX IF NOT EXISTS idx_regional_data_location ON regional_data(state, district);

-- ============================================================================
-- CONSTRAINTS & TRIGGERS
-- ============================================================================

-- Ensure borrower has required fields when profile is marked complete
CREATE OR REPLACE FUNCTION validate_borrower_profile() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.profile_complete = TRUE THEN
    IF NEW.age IS NULL OR NEW.monthly_income <= 0 OR NEW.business_type IS NULL THEN
      RAISE EXCEPTION 'Cannot mark profile complete without required fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER borrower_profile_validation
BEFORE UPDATE ON borrowers
FOR EACH ROW
EXECUTE FUNCTION validate_borrower_profile();

-- ============================================================================
-- SAMPLE DATA (for testing)
-- ============================================================================

-- INSERT INTO regional_data (state, district, weather_risk_score, economic_health_score, agricultural_risk_score)
-- VALUES 
--   ('Maharashtra', 'Pune', 45, 75, 50),
--   ('Karnataka', 'Bangalore', 40, 80, 48),
--   ('Tamil Nadu', 'Chennai', 55, 78, 52)
-- ON CONFLICT (state, district) DO NOTHING;
