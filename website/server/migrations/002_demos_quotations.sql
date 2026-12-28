-- Demonstrations and quotations.

CREATE TABLE demos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enquiry_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  starts_at DATETIME NOT NULL,
  minutes SMALLINT UNSIGNED NOT NULL,
  how VARCHAR(10) NOT NULL,
  place VARCHAR(200) NOT NULL DEFAULT '',
  state VARCHAR(10) NOT NULL DEFAULT 'planned',
  outcome TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  KEY demos_time (state, starts_at),
  KEY demos_enquiry (enquiry_id),
  CONSTRAINT demos_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT demos_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Money is kept in the smallest unit (paise, cents), percentages in hundredths.
CREATE TABLE quotes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  number VARCHAR(24) CHARACTER SET ascii NOT NULL,
  enquiry_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  currency CHAR(3) CHARACTER SET ascii NOT NULL,
  bill_to VARCHAR(500) NOT NULL,

  brand VARCHAR(60) NOT NULL DEFAULT '',
  seller VARCHAR(400) NOT NULL DEFAULT '',
  discount BIGINT UNSIGNED NOT NULL DEFAULT 0,
  tax_name VARCHAR(30) NOT NULL DEFAULT '',
  tax_rate SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  valid_until DATE NOT NULL,
  notes TEXT NOT NULL,
  terms TEXT NOT NULL,
  state VARCHAR(10) NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY quotes_number (number),
  KEY quotes_enquiry (enquiry_id),
  CONSTRAINT quotes_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE,
  CONSTRAINT quotes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE quote_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  quote_id INT UNSIGNED NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  kind VARCHAR(12) NOT NULL,
  words VARCHAR(300) NOT NULL,
  quantity DECIMAL(9,2) NOT NULL,
  price BIGINT UNSIGNED NOT NULL,
  optional TINYINT(1) NOT NULL DEFAULT 0,
  KEY quote_items_quote (quote_id, position),
  CONSTRAINT quote_items_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
