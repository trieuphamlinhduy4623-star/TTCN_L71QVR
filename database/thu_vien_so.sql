--
-- PostgreSQL database dump
--

\restrict 8vSbaLvVeKgOEWCbLUCa78dvAT1gk5SxWo48PfEO3NJklFbGlk8hPer96S9VEhO

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-12-19 23:59:26

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 239 (class 1255 OID 17207)
-- Name: calculate_fine(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_fine(p_loan_id integer) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_due_date DATE;
  v_return_date DATE;
  v_fine_per_day DECIMAL;
  v_days_overdue INTEGER;
BEGIN
  SELECT due_date, return_date INTO v_due_date, v_return_date
  FROM book_loans
  WHERE loan_id = p_loan_id;
  
  SELECT CAST(value AS DECIMAL) INTO v_fine_per_day
  FROM settings
  WHERE key = 'fine_per_day';
  
  IF v_return_date IS NULL THEN
    v_days_overdue := CURRENT_DATE - v_due_date;
  ELSE
    v_days_overdue := v_return_date - v_due_date;
  END IF;
  
  IF v_days_overdue > 0 THEN
    RETURN v_days_overdue * v_fine_per_day;
  ELSE
    RETURN 0;
  END IF;
END;
$$;


--
-- TOC entry 241 (class 1255 OID 17209)
-- Name: update_expired_cards(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_expired_cards() RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE library_cards
  SET status = 'expired', updated_at = CURRENT_TIMESTAMP
  WHERE status = 'active' 
    AND expiry_date < CURRENT_DATE;
  
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;


--
-- TOC entry 238 (class 1255 OID 16977)
-- Name: update_overdue_items(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_overdue_items() RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_count INTEGER;
BEGIN
    UPDATE loan_items
    SET status = 'overdue'
    WHERE status = 'borrowing' 
        AND return_date IS NULL 
        AND due_date < CURRENT_DATE;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;


--
-- TOC entry 240 (class 1255 OID 17208)
-- Name: update_overdue_loans(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_overdue_loans() RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE book_loans
  SET status = 'overdue', updated_at = CURRENT_TIMESTAMP
  WHERE status = 'borrowed' 
    AND return_date IS NULL 
    AND due_date < CURRENT_DATE;
  
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;


--
-- TOC entry 237 (class 1255 OID 17210)
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 227 (class 1259 OID 17503)
-- Name: authors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.authors (
    author_id integer NOT NULL,
    name character varying(255) NOT NULL,
    bio text,
    birth_year integer,
    nationality character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5196 (class 0 OID 0)
-- Dependencies: 227
-- Name: TABLE authors; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.authors IS 'Bảng quản lý tác giả';


--
-- TOC entry 226 (class 1259 OID 17502)
-- Name: authors_author_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.authors_author_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5197 (class 0 OID 0)
-- Dependencies: 226
-- Name: authors_author_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.authors_author_id_seq OWNED BY public.authors.author_id;


--
-- TOC entry 230 (class 1259 OID 17550)
-- Name: book_authors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_authors (
    book_id integer NOT NULL,
    author_id integer NOT NULL
);


--
-- TOC entry 5198 (class 0 OID 0)
-- Dependencies: 230
-- Name: TABLE book_authors; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.book_authors IS 'Bảng liên kết sách - tác giả (many-to-many)';


--
-- TOC entry 236 (class 1259 OID 17636)
-- Name: book_loans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_loans (
    loan_id integer NOT NULL,
    book_id integer NOT NULL,
    user_id integer NOT NULL,
    reservation_id integer,
    loan_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    due_date timestamp without time zone NOT NULL,
    return_date timestamp without time zone,
    renewed_count integer DEFAULT 0 NOT NULL,
    max_renewals integer DEFAULT 2 NOT NULL,
    status character varying(20) DEFAULT 'dang_muon'::character varying NOT NULL,
    fine_amount numeric(10,2) DEFAULT 0 NOT NULL,
    fine_paid boolean DEFAULT false NOT NULL,
    notes text,
    created_by integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5199 (class 0 OID 0)
-- Dependencies: 236
-- Name: TABLE book_loans; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.book_loans IS 'Bảng quản lý phiếu mượn sách';


--
-- TOC entry 5200 (class 0 OID 0)
-- Dependencies: 236
-- Name: COLUMN book_loans.reservation_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_loans.reservation_id IS 'Liên kết với đặt trước (NULL nếu cho mượn trực tiếp tại quầy)';


--
-- TOC entry 5201 (class 0 OID 0)
-- Dependencies: 236
-- Name: COLUMN book_loans.renewed_count; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_loans.renewed_count IS 'Số lần đã gia hạn';


--
-- TOC entry 5202 (class 0 OID 0)
-- Dependencies: 236
-- Name: COLUMN book_loans.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_loans.status IS 'Trạng thái: dang_muon, qua_han, da_tra';


--
-- TOC entry 5203 (class 0 OID 0)
-- Dependencies: 236
-- Name: COLUMN book_loans.fine_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_loans.fine_amount IS 'Tiền phạt trả trễ (VNĐ)';


--
-- TOC entry 235 (class 1259 OID 17635)
-- Name: book_loans_loan_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.book_loans_loan_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5204 (class 0 OID 0)
-- Dependencies: 235
-- Name: book_loans_loan_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.book_loans_loan_id_seq OWNED BY public.book_loans.loan_id;


--
-- TOC entry 234 (class 1259 OID 17591)
-- Name: book_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_reservations (
    reservation_id integer NOT NULL,
    book_id integer NOT NULL,
    user_id integer NOT NULL,
    status character varying(20) DEFAULT 'cho_duyet'::character varying NOT NULL,
    reservation_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    approved_date timestamp without time zone,
    approved_by integer,
    expiry_date timestamp without time zone,
    rejected_date timestamp without time zone,
    rejected_by integer,
    rejection_reason text,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5205 (class 0 OID 0)
-- Dependencies: 234
-- Name: TABLE book_reservations; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.book_reservations IS 'Bảng quản lý đặt trước sách của độc giả';


--
-- TOC entry 5206 (class 0 OID 0)
-- Dependencies: 234
-- Name: COLUMN book_reservations.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_reservations.status IS 'Trạng thái: cho_duyet, da_duyet, tu_choi, da_muon, da_huy, het_han';


--
-- TOC entry 5207 (class 0 OID 0)
-- Dependencies: 234
-- Name: COLUMN book_reservations.expiry_date; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.book_reservations.expiry_date IS 'Hạn nhận sách: 3 ngày sau khi duyệt';


--
-- TOC entry 233 (class 1259 OID 17590)
-- Name: book_reservations_reservation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.book_reservations_reservation_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5208 (class 0 OID 0)
-- Dependencies: 233
-- Name: book_reservations_reservation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.book_reservations_reservation_id_seq OWNED BY public.book_reservations.reservation_id;


--
-- TOC entry 229 (class 1259 OID 17519)
-- Name: books; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.books (
    book_id integer NOT NULL,
    title character varying(500) NOT NULL,
    isbn character varying(50),
    publisher character varying(255),
    publish_year integer,
    category_id integer,
    description text,
    quantity integer DEFAULT 0 NOT NULL,
    available_quantity integer DEFAULT 0 NOT NULL,
    cover_image character varying(500),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT check_available CHECK (((available_quantity >= 0) AND (available_quantity <= quantity))),
    CONSTRAINT check_quantity CHECK ((quantity >= 0))
);


--
-- TOC entry 5209 (class 0 OID 0)
-- Dependencies: 229
-- Name: TABLE books; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.books IS 'Bảng quản lý đầu sách';


--
-- TOC entry 5210 (class 0 OID 0)
-- Dependencies: 229
-- Name: COLUMN books.quantity; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.books.quantity IS 'Tổng số sách trong kho';


--
-- TOC entry 5211 (class 0 OID 0)
-- Dependencies: 229
-- Name: COLUMN books.available_quantity; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.books.available_quantity IS 'Số sách khả dụng (chưa mượn/đặt trước)';


--
-- TOC entry 228 (class 1259 OID 17518)
-- Name: books_book_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.books_book_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5212 (class 0 OID 0)
-- Dependencies: 228
-- Name: books_book_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.books_book_id_seq OWNED BY public.books.book_id;


--
-- TOC entry 225 (class 1259 OID 17485)
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    category_id integer NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5213 (class 0 OID 0)
-- Dependencies: 225
-- Name: TABLE categories; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.categories IS 'Bảng quản lý thể loại sách';


--
-- TOC entry 224 (class 1259 OID 17484)
-- Name: categories_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_category_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5214 (class 0 OID 0)
-- Dependencies: 224
-- Name: categories_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_category_id_seq OWNED BY public.categories.category_id;


--
-- TOC entry 223 (class 1259 OID 17452)
-- Name: library_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.library_cards (
    card_id integer NOT NULL,
    user_id integer NOT NULL,
    card_number character varying(50) NOT NULL,
    issued_date date DEFAULT CURRENT_DATE NOT NULL,
    expiry_date date NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    max_books integer DEFAULT 5 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5215 (class 0 OID 0)
-- Dependencies: 223
-- Name: TABLE library_cards; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.library_cards IS 'Bảng quản lý thẻ độc giả';


--
-- TOC entry 5216 (class 0 OID 0)
-- Dependencies: 223
-- Name: COLUMN library_cards.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.library_cards.status IS 'Trạng thái: active, expired, suspended';


--
-- TOC entry 5217 (class 0 OID 0)
-- Dependencies: 223
-- Name: COLUMN library_cards.max_books; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.library_cards.max_books IS 'Số sách tối đa được mượn cùng lúc';


--
-- TOC entry 222 (class 1259 OID 17451)
-- Name: library_cards_card_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.library_cards_card_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5218 (class 0 OID 0)
-- Dependencies: 222
-- Name: library_cards_card_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.library_cards_card_id_seq OWNED BY public.library_cards.card_id;


--
-- TOC entry 219 (class 1259 OID 17183)
-- Name: settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.settings (
    key character varying(100) NOT NULL,
    value character varying(255) NOT NULL,
    description character varying(500)
);


--
-- TOC entry 232 (class 1259 OID 17570)
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    setting_id integer NOT NULL,
    key character varying(100) NOT NULL,
    value text NOT NULL,
    description text,
    data_type character varying(20) DEFAULT 'string'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5219 (class 0 OID 0)
-- Dependencies: 232
-- Name: TABLE system_settings; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.system_settings IS 'Bảng cấu hình hệ thống';


--
-- TOC entry 5220 (class 0 OID 0)
-- Dependencies: 232
-- Name: COLUMN system_settings.data_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.system_settings.data_type IS 'Kiểu dữ liệu: string, number, boolean, json';


--
-- TOC entry 231 (class 1259 OID 17569)
-- Name: system_settings_setting_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.system_settings_setting_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5221 (class 0 OID 0)
-- Dependencies: 231
-- Name: system_settings_setting_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.system_settings_setting_id_seq OWNED BY public.system_settings.setting_id;


--
-- TOC entry 221 (class 1259 OID 17426)
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    user_id integer NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(255) NOT NULL,
    phone character varying(20),
    address text,
    role character varying(20) DEFAULT 'reader'::character varying NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 5222 (class 0 OID 0)
-- Dependencies: 221
-- Name: TABLE users; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.users IS 'Bảng quản lý tài khoản người dùng';


--
-- TOC entry 5223 (class 0 OID 0)
-- Dependencies: 221
-- Name: COLUMN users.role; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.role IS 'Vai trò: admin, librarian, reader';


--
-- TOC entry 5224 (class 0 OID 0)
-- Dependencies: 221
-- Name: COLUMN users.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.status IS 'Trạng thái: active, suspended, inactive';


--
-- TOC entry 220 (class 1259 OID 17425)
-- Name: users_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5225 (class 0 OID 0)
-- Dependencies: 220
-- Name: users_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_user_id_seq OWNED BY public.users.user_id;


--
-- TOC entry 4920 (class 2604 OID 17506)
-- Name: authors author_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors ALTER COLUMN author_id SET DEFAULT nextval('public.authors_author_id_seq'::regclass);


--
-- TOC entry 4937 (class 2604 OID 17639)
-- Name: book_loans loan_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans ALTER COLUMN loan_id SET DEFAULT nextval('public.book_loans_loan_id_seq'::regclass);


--
-- TOC entry 4932 (class 2604 OID 17594)
-- Name: book_reservations reservation_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations ALTER COLUMN reservation_id SET DEFAULT nextval('public.book_reservations_reservation_id_seq'::regclass);


--
-- TOC entry 4923 (class 2604 OID 17522)
-- Name: books book_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books ALTER COLUMN book_id SET DEFAULT nextval('public.books_book_id_seq'::regclass);


--
-- TOC entry 4917 (class 2604 OID 17488)
-- Name: categories category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN category_id SET DEFAULT nextval('public.categories_category_id_seq'::regclass);


--
-- TOC entry 4911 (class 2604 OID 17455)
-- Name: library_cards card_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_cards ALTER COLUMN card_id SET DEFAULT nextval('public.library_cards_card_id_seq'::regclass);


--
-- TOC entry 4928 (class 2604 OID 17573)
-- Name: system_settings setting_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings ALTER COLUMN setting_id SET DEFAULT nextval('public.system_settings_setting_id_seq'::regclass);


--
-- TOC entry 4906 (class 2604 OID 17429)
-- Name: users user_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN user_id SET DEFAULT nextval('public.users_user_id_seq'::regclass);


--
-- TOC entry 5181 (class 0 OID 17503)
-- Dependencies: 227
-- Data for Name: authors; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (1, 'Robert C. Martin', 'Chuyên gia phần mềm, tác giả Clean Code', 1952, 'Mỹ', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (2, 'Martin Fowler', 'Tác giả nổi tiếng về refactoring và design patterns', 1963, 'Anh', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (3, 'Nguyễn Nhật Ánh', 'Nhà văn nổi tiếng Việt Nam', 1955, 'Việt Nam', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (4, 'Tô Hoài', 'Nhà văn, tác giả Dế Mèn phiêu lưu ký', 1920, 'Việt Nam', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (6, 'Haruki Murakami', 'Nhà văn Nhật Bản nổi tiếng', 1949, 'Nhật Bản', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (7, 'Yuval Noah Harari', 'Sử học, tác giả Sapiens', 1976, 'Israel', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (5, 'Dale Carnegie', 'Tác giả sách về kỹ năng giao tiếp FF', NULL, 'Mỹ', '2026-12-04 16:48:20.408374', '2026-12-04 17:09:33.046067');
INSERT INTO public.authors (author_id, name, bio, birth_year, nationality, created_at, updated_at) VALUES (9, 'Linhduy', '343qd', NULL, 'viet nam', '2026-12-17 11:18:59.397981', '2026-12-17 11:18:59.397981');


--
-- TOC entry 5184 (class 0 OID 17550)
-- Dependencies: 230
-- Data for Name: book_authors; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.book_authors (book_id, author_id) VALUES (1, 1);
INSERT INTO public.book_authors (book_id, author_id) VALUES (2, 2);
INSERT INTO public.book_authors (book_id, author_id) VALUES (3, 2);
INSERT INTO public.book_authors (book_id, author_id) VALUES (4, 3);
INSERT INTO public.book_authors (book_id, author_id) VALUES (5, 4);
INSERT INTO public.book_authors (book_id, author_id) VALUES (6, 5);
INSERT INTO public.book_authors (book_id, author_id) VALUES (7, 6);
INSERT INTO public.book_authors (book_id, author_id) VALUES (8, 7);
INSERT INTO public.book_authors (book_id, author_id) VALUES (11, 5);


--
-- TOC entry 5190 (class 0 OID 17636)
-- Dependencies: 236
-- Data for Name: book_loans; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (2, 1, 3, 1, '2026-12-05 01:48:14.924778', '2026-12-19 01:48:14.926', '2026-12-05 01:48:33.322753', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-05 01:48:14.924778', '2026-12-05 01:48:33.322753');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (1, 4, 3, 2, '2026-12-05 01:48:12.960581', '2026-12-19 01:48:12.976', '2026-12-05 01:48:35.53115', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-05 01:48:12.960581', '2026-12-05 01:48:35.53115');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (3, 4, 7, 3, '2026-12-06 21:48:10.370763', '2026-12-20 21:48:10.382', '2026-12-06 21:51:42.580425', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-06 21:48:10.370763', '2026-12-06 21:51:42.580425');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (4, 1, 3, NULL, '2026-12-06 21:52:59.830444', '2026-12-20 21:52:59.844', '2026-12-06 21:53:14.7147', 0, 2, 'da_tra', 0.00, false, 'gf', 2, '2026-12-06 21:52:59.830444', '2026-12-06 21:53:14.7147');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (5, 1, 7, 4, '2026-12-06 23:09:19.885353', '2027-01-03 23:09:19.899', '2026-12-15 00:10:45.07433', 1, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-06 23:09:19.885353', '2026-12-15 00:10:45.07433');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (6, 4, 7, 5, '2026-12-15 00:16:49.077339', '2026-12-29 00:16:49.089', '2026-12-15 00:16:58.859832', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-15 00:16:49.077339', '2026-12-15 00:16:58.859832');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (7, 1, 7, NULL, '2026-12-15 00:19:27.31572', '2026-12-29 00:19:27.331', '2026-12-15 00:20:59.888611', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-15 00:19:27.31572', '2026-12-15 00:20:59.888611');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (9, 1, 7, NULL, '2026-12-15 00:24:30.000003', '2026-12-29 00:24:30.029', '2026-12-15 00:24:32.813216', 0, 2, 'da_tra', 0.00, false, '34', 2, '2026-12-15 00:24:30.000003', '2026-12-15 00:24:32.813216');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (11, 1, 7, NULL, '2026-12-15 00:28:02.02121', '2026-12-29 00:28:02.042', '2026-12-15 00:28:23.607319', 0, 2, 'da_tra', 50000.00, true, '23434
[SÁCH HỎNG] Phạt 50.000 VNĐ. rach', 2, '2026-12-15 00:28:02.02121', '2026-12-15 00:28:23.607319');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (12, 1, 2, NULL, '2026-11-21 15:52:53.059696', '2026-12-05 15:52:53.059696', '2026-12-15 15:53:21.017741', 0, 2, 'da_tra', 55000.00, true, NULL, 1, '2026-12-15 15:52:53.059696', '2026-12-15 15:53:41.237483');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (13, 4, 2, NULL, '2026-11-01 15:54:15.256249', '2026-11-15 15:54:15.256249', '2026-12-15 15:54:39.681771', 0, 2, 'da_tra', 155000.00, true, NULL, 1, '2026-12-15 15:54:15.256249', '2026-12-15 15:54:48.785524');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (14, 6, 2, NULL, '2026-11-26 15:55:35.792855', '2026-12-10 15:55:35.792855', '2026-12-15 15:56:08.442963', 0, 2, 'da_tra', 50000.00, true, '[SÁCH HỎNG] Phạt 50.000 VNĐ. rach', 1, '2026-12-15 15:55:35.792855', '2026-12-15 15:56:08.442963');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (15, 6, 2, NULL, '2026-11-26 15:56:48.761297', '2026-12-10 15:56:48.761297', '2026-12-15 15:57:25.097702', 0, 2, 'da_tra', 50000.00, true, '[SÁCH HỎNG] Phạt 50.000 VNĐ. rach', 1, '2026-12-15 15:56:48.761297', '2026-12-15 15:57:25.097702');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (16, 7, 3, NULL, '2026-11-16 15:59:08.572405', '2026-11-30 15:59:08.572405', '2026-12-15 15:59:30.411514', 0, 2, 'da_tra', 130000.00, true, '[SÁCH HỎNG] Phí hỏng: 50.000 VNĐ + Phí quá hạn 16 ngày: 80.000 VNĐ. Tổng: 130.000 VNĐ. rach', 1, '2026-12-15 15:59:08.572405', '2026-12-15 15:59:30.411514');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (17, 7, 3, NULL, '2026-11-16 16:00:04.966943', '2026-11-30 16:00:04.966943', '2026-12-15 16:04:06.134642', 0, 2, 'da_tra', 130000.00, true, '[SÁCH HỎNG] Phí hỏng: 50.000 VNĐ + Phí quá hạn 16 ngày: 80.000 VNĐ. Tổng: 130.000 VNĐ. dsf', 1, '2026-12-15 16:00:04.966943', '2026-12-15 16:04:06.134642');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (18, 1, 7, NULL, '2026-12-15 16:06:00.277235', '2026-12-29 16:06:00.289', '2026-12-15 16:13:59.174991', 0, 2, 'da_tra', 50000.00, true, 'er
[SÁCH HỎNG] Phạt 50.000 VNĐ. dfds', 2, '2026-12-15 16:06:00.277235', '2026-12-15 16:13:59.174991');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (19, 1, 7, NULL, '2026-12-15 16:14:57.962732', '2026-12-29 16:14:57.98', '2026-12-15 16:20:46.794751', 0, 2, 'da_tra', 100000.00, true, 'eer
[SÁCH MẤT] Phí mất: 100.000 VNĐ. Tổng: 100.000 VNĐ. gdfg', 2, '2026-12-15 16:14:57.962732', '2026-12-15 16:20:46.794751');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (21, 11, 6, 8, '2026-12-15 16:22:23.261224', '2026-12-29 16:22:23.263', '2026-12-15 16:24:03.023918', 0, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-15 16:22:23.261224', '2026-12-15 16:24:03.023918');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (20, 1, 7, NULL, '2026-12-15 16:21:42.729421', '2026-12-29 16:21:42.746', '2026-12-15 16:24:04.785228', 0, 2, 'da_tra', 0.00, false, '343', 2, '2026-12-15 16:21:42.729421', '2026-12-15 16:24:04.785228');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (22, 3, 6, 9, '2026-12-17 10:16:03.628168', '2026-12-31 10:16:03.637', '2026-12-17 10:18:54.764612', 0, 2, 'da_tra', 100000.00, true, '[SÁCH MẤT] Phí mất: 100.000 VNĐ. Tổng: 100.000 VNĐ. h', 2, '2026-12-17 10:16:03.628168', '2026-12-17 10:18:54.764612');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (23, 1, 7, NULL, '2026-12-17 10:19:58.895766', '2026-12-31 10:19:58.907', '2026-12-17 10:20:33.092999', 0, 2, 'da_tra', 100000.00, true, '4
[SÁCH MẤT] Phí mất: 100.000 VNĐ. Tổng: 100.000 VNĐ. 3ss', 2, '2026-12-17 10:19:58.895766', '2026-12-17 10:20:33.092999');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (24, 11, 7, NULL, '2026-12-17 10:32:11.062563', '2026-12-31 10:32:11.067', '2026-12-17 10:32:19.415029', 0, 2, 'da_tra', 0.00, false, '3', 2, '2026-12-17 10:32:11.062563', '2026-12-17 10:32:19.415029');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (25, 6, 6, 11, '2026-12-17 10:45:08.062174', '2027-01-28 10:45:08.071', '2026-12-17 10:45:49.746244', 2, 2, 'da_tra', 0.00, false, NULL, 2, '2026-12-17 10:45:08.062174', '2026-12-17 10:45:49.746244');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (26, 4, 9, 12, '2026-12-17 11:14:24.768318', '2027-01-28 11:14:24.77', '2026-12-17 11:16:01.4741', 2, 2, 'da_tra', 100000.00, true, '[SÁCH MẤT] Phí mất: 100.000 VNĐ. Tổng: 100.000 VNĐ. ư', 2, '2026-12-17 11:14:24.768318', '2026-12-17 11:16:01.4741');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (27, 11, 7, NULL, '2026-12-17 11:16:37.632783', '2026-12-31 11:16:37.644', '2026-12-17 11:17:28.78163', 0, 2, 'da_tra', 0.00, false, 'e', 2, '2026-12-17 11:16:37.632783', '2026-12-17 11:17:28.78163');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (28, 5, 9, 16, '2026-12-17 11:21:46.250548', '2026-12-31 11:21:46.253', NULL, 0, 2, 'dang_muon', 0.00, false, NULL, 2, '2026-12-17 11:21:46.250548', '2026-12-17 11:21:46.250548');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (29, 6, 9, 15, '2026-12-17 11:21:47.598074', '2026-12-31 11:21:47.599', NULL, 0, 2, 'dang_muon', 0.00, false, NULL, 2, '2026-12-17 11:21:47.598074', '2026-12-17 11:21:47.598074');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (30, 1, 9, 14, '2026-12-17 11:21:49.050407', '2026-12-31 11:21:49.052', NULL, 0, 2, 'dang_muon', 0.00, false, NULL, 2, '2026-12-17 11:21:49.050407', '2026-12-17 11:21:49.050407');
INSERT INTO public.book_loans (loan_id, book_id, user_id, reservation_id, loan_date, due_date, return_date, renewed_count, max_renewals, status, fine_amount, fine_paid, notes, created_by, created_at, updated_at) VALUES (31, 11, 9, 13, '2026-12-17 11:21:50.920025', '2026-12-31 11:21:50.922', NULL, 0, 2, 'dang_muon', 0.00, false, NULL, 2, '2026-12-17 11:21:50.920025', '2026-12-17 11:21:50.920025');


--
-- TOC entry 5188 (class 0 OID 17591)
-- Dependencies: 234
-- Data for Name: book_reservations; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (2, 4, 3, 'da_muon', '2026-12-05 01:47:39.292777', '2026-12-05 01:47:59.021721', 2, '2026-12-08 01:47:59.022', NULL, NULL, NULL, NULL, '2026-12-05 01:47:39.292777', '2026-12-05 01:48:12.960581');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (1, 1, 3, 'da_muon', '2026-12-05 01:45:27.533681', '2026-12-05 01:48:03.380767', 2, '2026-12-08 01:48:03.381', NULL, NULL, NULL, NULL, '2026-12-05 01:45:27.533681', '2026-12-05 01:48:14.924778');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (3, 4, 7, 'da_muon', '2026-12-06 21:47:21.384693', '2026-12-06 21:47:48.298432', 2, '2026-12-09 21:47:48.299', NULL, NULL, NULL, NULL, '2026-12-06 21:47:21.384693', '2026-12-06 21:48:10.370763');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (4, 1, 7, 'da_muon', '2026-12-06 23:08:16.436474', '2026-12-06 23:08:32.960726', 2, '2026-12-09 23:08:32.967', NULL, NULL, NULL, NULL, '2026-12-06 23:08:16.436474', '2026-12-06 23:09:19.885353');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (5, 4, 7, 'da_muon', '2026-12-15 00:16:12.65395', '2026-12-15 00:16:25.573456', 2, '2026-12-18 00:16:25.573', NULL, NULL, NULL, NULL, '2026-12-15 00:16:12.65395', '2026-12-15 00:16:49.077339');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (6, 1, 6, 'tu_choi', '2026-12-15 00:44:15.960748', NULL, NULL, NULL, '2026-12-15 00:44:48.316148', 2, 'fdsf', NULL, '2026-12-15 00:44:15.960748', '2026-12-15 00:44:48.316148');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (8, 11, 6, 'da_muon', '2026-12-15 16:21:22.698389', '2026-12-15 16:22:06.558443', 2, '2026-12-18 16:22:06.559', NULL, NULL, NULL, NULL, '2026-12-15 16:21:22.698389', '2026-12-15 16:22:23.261224');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (7, 4, 6, 'da_huy', '2026-12-15 15:49:48.837961', '2026-12-15 15:50:03.528074', 2, '2026-12-18 15:50:03.528', NULL, NULL, NULL, NULL, '2026-12-15 15:49:48.837961', '2026-12-16 20:31:01.609555');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (9, 3, 6, 'da_muon', '2026-12-17 10:15:37.614372', '2026-12-17 10:15:56.022658', 2, '2026-12-20 10:15:56.028', NULL, NULL, NULL, NULL, '2026-12-17 10:15:37.614372', '2026-12-17 10:16:03.628168');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (10, 11, 6, 'tu_choi', '2026-12-17 10:30:50.260926', NULL, NULL, NULL, '2026-12-17 10:32:03.218547', 2, '3fsdf', NULL, '2026-12-17 10:30:50.260926', '2026-12-17 10:32:03.218547');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (11, 6, 6, 'da_muon', '2026-12-17 10:44:51.597211', '2026-12-17 10:45:05.442862', 2, '2026-12-20 10:45:05.443', NULL, NULL, NULL, NULL, '2026-12-17 10:44:51.597211', '2026-12-17 10:45:08.062174');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (12, 4, 9, 'da_muon', '2026-12-17 11:13:42.425296', '2026-12-17 11:14:17.30498', 2, '2026-12-20 11:14:17.316', NULL, NULL, NULL, NULL, '2026-12-17 11:13:42.425296', '2026-12-17 11:14:24.768318');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (16, 5, 9, 'da_muon', '2026-12-17 11:21:24.282266', '2026-12-17 11:21:37.250459', 2, '2026-12-20 11:21:37.251', NULL, NULL, NULL, NULL, '2026-12-17 11:21:24.282266', '2026-12-17 11:21:46.250548');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (15, 6, 9, 'da_muon', '2026-12-17 11:21:21.444019', '2026-12-17 11:21:38.82074', 2, '2026-12-20 11:21:38.821', NULL, NULL, NULL, NULL, '2026-12-17 11:21:21.444019', '2026-12-17 11:21:47.598074');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (14, 1, 9, 'da_muon', '2026-12-17 11:21:18.277166', '2026-12-17 11:21:40.735448', 2, '2026-12-20 11:21:40.736', NULL, NULL, NULL, NULL, '2026-12-17 11:21:18.277166', '2026-12-17 11:21:49.050407');
INSERT INTO public.book_reservations (reservation_id, book_id, user_id, status, reservation_date, approved_date, approved_by, expiry_date, rejected_date, rejected_by, rejection_reason, notes, created_at, updated_at) VALUES (13, 11, 9, 'da_muon', '2026-12-17 11:17:38.382783', '2026-12-17 11:21:42.651851', 2, '2026-12-20 11:21:42.652', NULL, NULL, NULL, NULL, '2026-12-17 11:17:38.382783', '2026-12-17 11:21:50.920025');


--
-- TOC entry 5183 (class 0 OID 17519)
-- Dependencies: 229
-- Data for Name: books; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (8, 'Sapiens: Lược Sử Loài Người', '978-6045255827', 'NXB Tri Thức', 2018, 5, 'Lịch sử tiến hóa của loài người', 18, 18, NULL, '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (9, 'The Pragmatic Programmer', '978-0135957059', 'Addison-Wesley', 2019, 1, 'From Journeyman to Master', 10, 10, NULL, '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (2, 'Refactoring: Improving the Design of Existing Code', '978-0201485677', 'Addison-Wesley', 1999, 1, 'Kỹ thuật tái cấu trúc code hiệu quả', 9, 9, NULL, '2026-12-04 16:48:20.408374', '2026-12-05 01:39:32.557653');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (4, 'Cho Tôi Xin Một Vé Đi Tuổi Thơ', '978-6041226063', 'NXB Trẻ', 2012, 2, 'Truyện thiếu nhi của Nguyễn Nhật Ánh', 14, 14, NULL, '2026-12-04 16:48:20.408374', '2026-12-17 11:15:48.190269');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (11, 'fdsfsd', '978-604-1-12345-2', '43', 2100, 1, 'sdf', 1, 0, 'https://vi.pngtree.com/free-png-vectors/s%C3%A1ch', '2026-12-05 01:39:48.719049', '2026-12-17 11:17:38.382783');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (1, 'Clean Code: A Handbook of Agile Software Craftsmanship', '978-0132350884', 'Prentice Hall', 2008, 1, 'Hướng dẫn viết code sạch, dễ bảo trì', 8, 7, NULL, '2026-12-04 16:48:20.408374', '2026-12-17 11:21:18.277166');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (6, 'Đắc Nhân Tâm', '978-8935086870', 'NXB Tổng Hợp', 2016, 6, 'Nghệ thuật giao tiếp và ứng xử', 25, 24, NULL, '2026-12-04 16:48:20.408374', '2026-12-17 11:21:21.444019');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (5, 'Dế Mèn Phiêu Lưu Ký', '978-6042080422', 'NXB Kim Đồng', 2015, 2, 'Tác phẩm kinh điển văn học thiếu nhi Việt Nam', 20, 19, NULL, '2026-12-04 16:48:20.408374', '2026-12-17 11:21:24.282266');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (7, 'Kafka Bên Bờ Biển', '978-6041226087', 'NXB Hội Nhà Văn', 2019, 2, 'Tiểu thuyết của Haruki Murakami', 10, 10, NULL, '2026-12-04 16:48:20.408374', '2026-12-15 16:03:47.655674');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (10, 'Introduction to Algorithms', '978-0262033848', 'MIT Press', 2009, 1, 'Sách giáo khoa về thuật toán', 15, 15, NULL, '2026-12-04 16:48:20.408374', '2026-12-15 00:24:55.205415');
INSERT INTO public.books (book_id, title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image, created_at, updated_at) VALUES (3, 'Design Patterns: Elements of Reusable OO Software', '978-0201633612', 'Addison-Wesley', 1994, 1, 'Các mẫu thiết kế hướng đối tượng', 11, 11, NULL, '2026-12-04 16:48:20.408374', '2026-12-17 10:17:46.208487');


--
-- TOC entry 5179 (class 0 OID 17485)
-- Dependencies: 225
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (1, 'Công Nghệ', 'Sách về lập trình, công nghệ thông tin, AI, Machine Learning', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (3, 'Kinh Tế', 'Sách về kinh doanh, quản lý, tài chính', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (4, 'Khoa Học', 'Sách về vật lý, hóa học, sinh học, toán học', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (5, 'Lịch Sử', 'Sách về lịch sử Việt Nam và thế giới', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (6, 'Tâm Lý', 'Sách về tâm lý học, phát triển bản thân', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (7, 'Giáo Dục', 'Sách giáo khoa, tài liệu học tập', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (8, 'SSDF', 'RWER', '2026-12-04 17:09:24.687853', '2026-12-04 17:09:24.687853');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (10, 'vx     cvbchgh', 'gfhfghfghgf', '2026-12-17 10:21:12.618382', '2026-12-17 10:21:12.618382');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (11, 'ưer', 'ẻwe', '2026-12-17 11:18:33.224566', '2026-12-17 11:18:33.224566');
INSERT INTO public.categories (category_id, name, description, created_at, updated_at) VALUES (2, 'Văn Học1', 'Tiểu thuyết, truyện ngắn, thơ ca', '2026-12-04 16:48:20.408374', '2026-12-17 11:18:42.6051');


--
-- TOC entry 5177 (class 0 OID 17452)
-- Dependencies: 223
-- Data for Name: library_cards; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (1, 3, 'LC2024001', '2024-01-15', '2027-12-05', 'active', 5, '2026-12-04 16:48:20.408374', '2026-12-05 01:36:59.042713');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (2, 4, 'LC2024002', '2024-02-20', '2027-12-05', 'active', 5, '2026-12-04 16:48:20.408374', '2026-12-05 01:37:03.087461');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (3, 5, 'LC2024003', '2024-03-10', '2028-01-05', 'active', 5, '2026-12-04 16:48:20.408374', '2026-12-05 01:37:07.916173');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (4, 7, 'LIB1796566545592', '2026-12-06', '2027-12-06', 'active', 5, '2026-12-06 21:15:45.593515', '2026-12-06 21:15:45.593515');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (5, 6, 'LIB1796568435432', '2026-12-06', '2028-01-06', 'active', 5, '2026-12-06 21:47:15.43432', '2026-12-15 00:37:42.647294');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (7, 8, 'LIB1797431643420', '2026-12-16', '2028-12-16', 'active', 5, '2026-12-16 21:34:03.421066', '2026-12-16 21:34:11.741984');
INSERT INTO public.library_cards (card_id, user_id, card_number, issued_date, expiry_date, status, max_books, created_at, updated_at) VALUES (8, 9, 'LIB1797480806156', '2026-12-17', '2027-12-17', 'active', 5, '2026-12-17 11:13:26.15722', '2026-12-17 11:13:26.15722');


--
-- TOC entry 5173 (class 0 OID 17183)
-- Dependencies: 219
-- Data for Name: settings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.settings (key, value, description) VALUES ('max_loan_days', '14', 'Số ngày mượn tối đa');
INSERT INTO public.settings (key, value, description) VALUES ('fine_per_day', '5000', 'Phí phạt trễ hạn (VNĐ/ngày)');
INSERT INTO public.settings (key, value, description) VALUES ('max_renewals', '2', 'Số lần gia hạn tối đa');
INSERT INTO public.settings (key, value, description) VALUES ('reserve_hold_days', '3', 'Số ngày giữ sách đã đặt trước');
INSERT INTO public.settings (key, value, description) VALUES ('card_expiry_months', '12', 'Thời gian gia hạn thẻ mặc định (tháng)');
INSERT INTO public.settings (key, value, description) VALUES ('low_stock_threshold', '2', 'Ngưỡng cảnh báo tồn kho');
INSERT INTO public.settings (key, value, description) VALUES ('card_expiry_warning_days', '30', 'Cảnh báo trước khi thẻ hết hạn (ngày)');
INSERT INTO public.settings (key, value, description) VALUES ('max_books', '3', 'Số sách mượn tối đa cùng lúc');


--
-- TOC entry 5186 (class 0 OID 17570)
-- Dependencies: 232
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (1, 'library_name', 'Thư Viện Số', 'Tên thư viện', 'string', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (2, 'loan_period_days', '14', 'Số ngày mượn sách mặc định', 'number', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (3, 'max_renewals', '2', 'Số lần gia hạn tối đa', 'number', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (5, 'max_books_per_user', '5', 'Số sách tối đa 1 người được mượn', 'number', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (6, 'reservation_expiry_days', '3', 'Số ngày hết hạn nhận sách đã đặt trước', 'number', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (7, 'library_address', 'Số 1 Đại Cồ Việt, Hà Nội', 'Địa chỉ thư viện', 'string', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (8, 'library_phone', '024-3869-4242', 'Số điện thoại thư viện', 'string', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (9, 'library_email', 'contact@library.vn', 'Email liên hệ', 'string', '2026-12-04 16:48:20.408374', '2026-12-04 16:48:20.408374');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (4, 'fine_per_day', '5000', 'Tiền phạt mỗi ngày trả trễ (VNĐ)', 'number', '2026-12-04 16:48:20.408374', '2026-12-15 16:13:12.40967');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (12, 'damaged_book_fine_percent', '50', 'Phạt % giá sách khi sách hỏng', 'string', '2026-12-15 16:13:12.40967', '2026-12-15 16:13:12.40967');
INSERT INTO public.system_settings (setting_id, key, value, description, data_type, created_at, updated_at) VALUES (13, 'lost_book_fine_percent', '100', 'Phạt % giá sách khi sách mất', 'string', '2026-12-15 16:13:12.40967', '2026-12-15 16:13:12.40967');


--
-- TOC entry 5175 (class 0 OID 17426)
-- Dependencies: 221
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (1, 'admin@library.com', '$2b$10$h2Qq2h0UB.cfZScNNEY8aOrsHoYboXR1n.ISx4uBVAo2YjGSRNVMm', 'Quản Trị Viên', '0901234567', 'Hà Nội', 'admin', 'active', '2026-12-04 16:48:20.408374', '2026-12-04 16:59:08.834059');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (2, 'librarian@library.com', '$2b$10$E3qdQj9HmAULy27OfJSLJuKWrZ.JhNbcQrnhiYQtVqLzwyun0UAMu', 'Thủ Thư Nguyễn Văn A', '0912345678', 'Hà Nội', 'librarian', 'active', '2026-12-04 16:48:20.408374', '2026-12-04 16:59:08.842142');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (3, 'reader1@gmail.com', '$2b$10$inSpwJECNMXAp/rS.OxHu.t5jZ7XrTn2FSwG.rgiRxSA/Qon7s6bC', 'Độc Giả Trần Thị B', '0923456789', 'Hồ Chí Minh', 'reader', 'active', '2026-12-04 16:48:20.408374', '2026-12-04 16:59:08.843005');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (4, 'reader2@gmail.com', '$2b$10$inSpwJECNMXAp/rS.OxHu.t5jZ7XrTn2FSwG.rgiRxSA/Qon7s6bC', 'Độc Giả Lê Văn C', '0934567890', 'Đà Nẵng', 'reader', 'active', '2026-12-04 16:48:20.408374', '2026-12-04 16:59:08.843601');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (5, 'reader3@gmail.com', '$2b$10$inSpwJECNMXAp/rS.OxHu.t5jZ7XrTn2FSwG.rgiRxSA/Qon7s6bC', 'Độc Giả Phạm Thị D', '0945678901', 'Hà Nội', 'reader', 'active', '2026-12-04 16:48:20.408374', '2026-12-04 16:59:08.844097');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (6, 'duy11@gmail.com', '$2b$10$MVnqEVsmrRbuCwEnQ055D.hYSDWdT/dVmXllkyQf7A2xh4Ma2bdfi', 'DFDF', '434234234324', NULL, 'reader', 'active', '2026-12-04 17:16:49.264105', '2026-12-04 17:16:49.264105');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (7, 'test@test.com', '$2b$10$sSl4Ueq4ewUPIj1nsFmvdebxd07ul2PeEO0CSoYOQYgoezbJvDqp2', 'FSDF', '32423', NULL, 'reader', 'active', '2026-12-04 17:19:19.348906', '2026-12-04 17:19:19.348906');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (8, 'duy1143@gmail.com', '$2b$10$oOus0bFIIE8Pd8sOh9ueau2gbKldKDfkG1SEBBUiGXsnNdn09GorS', 'd', '0123456789', '', 'reader', 'active', '2026-12-15 00:36:42.601024', '2026-12-16 21:33:05.820705');
INSERT INTO public.users (user_id, email, password_hash, full_name, phone, address, role, status, created_at, updated_at) VALUES (9, 'duy22@gmail.com', '$2b$10$ouM2NCgrAu03M5pPi93aKOCvVvVx.zTK4IPNpkUIvnT5/K9OKUf2m', 'Phạm Linh Duy Triệu', '0244234', NULL, 'reader', 'active', '2026-12-17 11:12:26.970989', '2026-12-17 11:12:26.970989');


--
-- TOC entry 5226 (class 0 OID 0)
-- Dependencies: 226
-- Name: authors_author_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.authors_author_id_seq', 9, true);


--
-- TOC entry 5227 (class 0 OID 0)
-- Dependencies: 235
-- Name: book_loans_loan_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.book_loans_loan_id_seq', 31, true);


--
-- TOC entry 5228 (class 0 OID 0)
-- Dependencies: 233
-- Name: book_reservations_reservation_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.book_reservations_reservation_id_seq', 16, true);


--
-- TOC entry 5229 (class 0 OID 0)
-- Dependencies: 228
-- Name: books_book_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.books_book_id_seq', 12, true);


--
-- TOC entry 5230 (class 0 OID 0)
-- Dependencies: 224
-- Name: categories_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_category_id_seq', 11, true);


--
-- TOC entry 5231 (class 0 OID 0)
-- Dependencies: 222
-- Name: library_cards_card_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.library_cards_card_id_seq', 8, true);


--
-- TOC entry 5232 (class 0 OID 0)
-- Dependencies: 231
-- Name: system_settings_setting_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.system_settings_setting_id_seq', 13, true);


--
-- TOC entry 5233 (class 0 OID 0)
-- Dependencies: 220
-- Name: users_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_user_id_seq', 9, true);


--
-- TOC entry 4972 (class 2606 OID 17516)
-- Name: authors authors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authors
    ADD CONSTRAINT authors_pkey PRIMARY KEY (author_id);


--
-- TOC entry 4983 (class 2606 OID 17556)
-- Name: book_authors book_authors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_authors
    ADD CONSTRAINT book_authors_pkey PRIMARY KEY (book_id, author_id);


--
-- TOC entry 4999 (class 2606 OID 17664)
-- Name: book_loans book_loans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans
    ADD CONSTRAINT book_loans_pkey PRIMARY KEY (loan_id);


--
-- TOC entry 4992 (class 2606 OID 17609)
-- Name: book_reservations book_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations
    ADD CONSTRAINT book_reservations_pkey PRIMARY KEY (reservation_id);


--
-- TOC entry 4975 (class 2606 OID 17540)
-- Name: books books_isbn_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_isbn_key UNIQUE (isbn);


--
-- TOC entry 4977 (class 2606 OID 17538)
-- Name: books books_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_pkey PRIMARY KEY (book_id);


--
-- TOC entry 4967 (class 2606 OID 17500)
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- TOC entry 4969 (class 2606 OID 17498)
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (category_id);


--
-- TOC entry 4961 (class 2606 OID 17473)
-- Name: library_cards library_cards_card_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_cards
    ADD CONSTRAINT library_cards_card_number_key UNIQUE (card_number);


--
-- TOC entry 4963 (class 2606 OID 17471)
-- Name: library_cards library_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_cards
    ADD CONSTRAINT library_cards_pkey PRIMARY KEY (card_id);


--
-- TOC entry 4949 (class 2606 OID 17191)
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (key);


--
-- TOC entry 4988 (class 2606 OID 17588)
-- Name: system_settings system_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_key_key UNIQUE (key);


--
-- TOC entry 4990 (class 2606 OID 17586)
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (setting_id);


--
-- TOC entry 4965 (class 2606 OID 17475)
-- Name: library_cards unique_user_card; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_cards
    ADD CONSTRAINT unique_user_card UNIQUE (user_id);


--
-- TOC entry 4954 (class 2606 OID 17447)
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- TOC entry 4956 (class 2606 OID 17445)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- TOC entry 4973 (class 1259 OID 17517)
-- Name: idx_authors_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_authors_name ON public.authors USING btree (name);


--
-- TOC entry 4984 (class 1259 OID 17568)
-- Name: idx_book_authors_author; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_book_authors_author ON public.book_authors USING btree (author_id);


--
-- TOC entry 4985 (class 1259 OID 17567)
-- Name: idx_book_authors_book; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_book_authors_book ON public.book_authors USING btree (book_id);


--
-- TOC entry 4978 (class 1259 OID 17548)
-- Name: idx_books_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_books_category ON public.books USING btree (category_id);


--
-- TOC entry 4979 (class 1259 OID 17547)
-- Name: idx_books_isbn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_books_isbn ON public.books USING btree (isbn);


--
-- TOC entry 4980 (class 1259 OID 17549)
-- Name: idx_books_publish_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_books_publish_year ON public.books USING btree (publish_year);


--
-- TOC entry 4981 (class 1259 OID 17546)
-- Name: idx_books_title; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_books_title ON public.books USING btree (title);


--
-- TOC entry 4957 (class 1259 OID 17482)
-- Name: idx_cards_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_number ON public.library_cards USING btree (card_number);


--
-- TOC entry 4958 (class 1259 OID 17483)
-- Name: idx_cards_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_status ON public.library_cards USING btree (status);


--
-- TOC entry 4959 (class 1259 OID 17481)
-- Name: idx_cards_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_user ON public.library_cards USING btree (user_id);


--
-- TOC entry 4970 (class 1259 OID 17501)
-- Name: idx_categories_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_name ON public.categories USING btree (name);


--
-- TOC entry 5000 (class 1259 OID 17686)
-- Name: idx_loans_book; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_book ON public.book_loans USING btree (book_id);


--
-- TOC entry 5001 (class 1259 OID 17688)
-- Name: idx_loans_due_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_due_date ON public.book_loans USING btree (due_date);


--
-- TOC entry 5002 (class 1259 OID 17689)
-- Name: idx_loans_reservation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_reservation ON public.book_loans USING btree (reservation_id);


--
-- TOC entry 5003 (class 1259 OID 17690)
-- Name: idx_loans_return_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_return_date ON public.book_loans USING btree (return_date);


--
-- TOC entry 5004 (class 1259 OID 17687)
-- Name: idx_loans_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_status ON public.book_loans USING btree (status);


--
-- TOC entry 5005 (class 1259 OID 17685)
-- Name: idx_loans_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_loans_user ON public.book_loans USING btree (user_id);


--
-- TOC entry 4993 (class 1259 OID 17631)
-- Name: idx_reservations_book; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reservations_book ON public.book_reservations USING btree (book_id);


--
-- TOC entry 4994 (class 1259 OID 17634)
-- Name: idx_reservations_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reservations_date ON public.book_reservations USING btree (reservation_date);


--
-- TOC entry 4995 (class 1259 OID 17633)
-- Name: idx_reservations_expiry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reservations_expiry ON public.book_reservations USING btree (expiry_date);


--
-- TOC entry 4996 (class 1259 OID 17632)
-- Name: idx_reservations_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reservations_status ON public.book_reservations USING btree (status);


--
-- TOC entry 4997 (class 1259 OID 17630)
-- Name: idx_reservations_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reservations_user ON public.book_reservations USING btree (user_id);


--
-- TOC entry 4986 (class 1259 OID 17589)
-- Name: idx_settings_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_settings_key ON public.system_settings USING btree (key);


--
-- TOC entry 4950 (class 1259 OID 17448)
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- TOC entry 4951 (class 1259 OID 17449)
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- TOC entry 4952 (class 1259 OID 17450)
-- Name: idx_users_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_status ON public.users USING btree (status);


--
-- TOC entry 5021 (class 2620 OID 17694)
-- Name: authors update_authors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_authors_updated_at BEFORE UPDATE ON public.authors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5025 (class 2620 OID 17698)
-- Name: book_loans update_book_loans_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_book_loans_updated_at BEFORE UPDATE ON public.book_loans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5024 (class 2620 OID 17697)
-- Name: book_reservations update_book_reservations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_book_reservations_updated_at BEFORE UPDATE ON public.book_reservations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5022 (class 2620 OID 17695)
-- Name: books update_books_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_books_updated_at BEFORE UPDATE ON public.books FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5020 (class 2620 OID 17693)
-- Name: categories update_categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5019 (class 2620 OID 17692)
-- Name: library_cards update_library_cards_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_library_cards_updated_at BEFORE UPDATE ON public.library_cards FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5023 (class 2620 OID 17696)
-- Name: system_settings update_system_settings_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON public.system_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5018 (class 2620 OID 17691)
-- Name: users update_users_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- TOC entry 5008 (class 2606 OID 17562)
-- Name: book_authors book_authors_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_authors
    ADD CONSTRAINT book_authors_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.authors(author_id) ON DELETE CASCADE;


--
-- TOC entry 5009 (class 2606 OID 17557)
-- Name: book_authors book_authors_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_authors
    ADD CONSTRAINT book_authors_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(book_id) ON DELETE CASCADE;


--
-- TOC entry 5014 (class 2606 OID 17665)
-- Name: book_loans book_loans_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans
    ADD CONSTRAINT book_loans_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(book_id) ON DELETE CASCADE;


--
-- TOC entry 5015 (class 2606 OID 17680)
-- Name: book_loans book_loans_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans
    ADD CONSTRAINT book_loans_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(user_id);


--
-- TOC entry 5016 (class 2606 OID 17675)
-- Name: book_loans book_loans_reservation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans
    ADD CONSTRAINT book_loans_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES public.book_reservations(reservation_id);


--
-- TOC entry 5017 (class 2606 OID 17670)
-- Name: book_loans book_loans_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_loans
    ADD CONSTRAINT book_loans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- TOC entry 5010 (class 2606 OID 17620)
-- Name: book_reservations book_reservations_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations
    ADD CONSTRAINT book_reservations_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(user_id);


--
-- TOC entry 5011 (class 2606 OID 17610)
-- Name: book_reservations book_reservations_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations
    ADD CONSTRAINT book_reservations_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(book_id) ON DELETE CASCADE;


--
-- TOC entry 5012 (class 2606 OID 17625)
-- Name: book_reservations book_reservations_rejected_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations
    ADD CONSTRAINT book_reservations_rejected_by_fkey FOREIGN KEY (rejected_by) REFERENCES public.users(user_id);


--
-- TOC entry 5013 (class 2606 OID 17615)
-- Name: book_reservations book_reservations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reservations
    ADD CONSTRAINT book_reservations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- TOC entry 5007 (class 2606 OID 17541)
-- Name: books books_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(category_id) ON DELETE SET NULL;


--
-- TOC entry 5006 (class 2606 OID 17476)
-- Name: library_cards library_cards_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_cards
    ADD CONSTRAINT library_cards_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


-- Completed on 2026-12-19 23:59:27

--
-- PostgreSQL database dump complete
--

\unrestrict 8vSbaLvVeKgOEWCbLUCa78dvAT1gk5SxWo48PfEO3NJklFbGlk8hPer96S9VEhO

