-- The quick enquiry: which form it was ("full", "quick", or "added": quick, with details added later),
-- and which of the three installations it is about.
-- One statement for both, so the step is never half done.

ALTER TABLE enquiries
  ADD COLUMN form VARCHAR(10) NOT NULL DEFAULT 'full' AFTER kind,
  ADD COLUMN setup VARCHAR(20) NOT NULL DEFAULT '' AFTER solution;
