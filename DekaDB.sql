--
-- PostgreSQL database dump
--

\restrict EmiffLie6TiJSiQCkWwYxlzjnH4sEcsWl2Vt3e6PN09KTYOct43yCPr9JyGOAbV

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

-- Started on 2026-04-19 13:28:42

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
-- TOC entry 277 (class 1255 OID 32971)
-- Name: update_stock_status(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_stock_status() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.min_qty IS NOT NULL AND NEW.qty <= 0 THEN
    NEW.status := 'out of stock';
  ELSIF NEW.min_qty IS NOT NULL AND NEW.qty <= NEW.min_qty THEN
    NEW.status := 'low';
  ELSE
    NEW.status := 'ok';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION public.update_stock_status() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 219 (class 1259 OID 32972)
-- Name: account_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.account_requests (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(150) NOT NULL,
    requested_role_id integer NOT NULL,
    requested_branch_id integer NOT NULL,
    reason text,
    status character varying(20) DEFAULT 'pending'::character varying,
    reviewed_by integer,
    reviewed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.account_requests OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 32984)
-- Name: account_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.account_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.account_requests_id_seq OWNER TO postgres;

--
-- TOC entry 5412 (class 0 OID 0)
-- Dependencies: 220
-- Name: account_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.account_requests_id_seq OWNED BY public.account_requests.id;


--
-- TOC entry 221 (class 1259 OID 32985)
-- Name: alerts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.alerts (
    id integer NOT NULL,
    icon character varying(50),
    color character varying(50),
    message text NOT NULL,
    link character varying(100)
);


ALTER TABLE public.alerts OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 32992)
-- Name: alerts_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.alerts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.alerts_id_seq OWNER TO postgres;

--
-- TOC entry 5413 (class 0 OID 0)
-- Dependencies: 222
-- Name: alerts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.alerts_id_seq OWNED BY public.alerts.id;


--
-- TOC entry 223 (class 1259 OID 32993)
-- Name: app_users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.app_users (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash text NOT NULL,
    role_id integer NOT NULL,
    is_active boolean DEFAULT true,
    failed_login_attempts integer DEFAULT 0,
    locked_until timestamp without time zone,
    last_login timestamp without time zone,
    created_by integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.app_users OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 33007)
-- Name: app_users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.app_users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.app_users_id_seq OWNER TO postgres;

--
-- TOC entry 5414 (class 0 OID 0)
-- Dependencies: 224
-- Name: app_users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.app_users_id_seq OWNED BY public.app_users.id;


--
-- TOC entry 225 (class 1259 OID 33008)
-- Name: branches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.branches (
    id integer NOT NULL,
    branch_code character varying(20) NOT NULL,
    branch_name character varying(100) NOT NULL,
    address text,
    city character varying(100),
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.branches OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 33018)
-- Name: branches_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.branches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.branches_id_seq OWNER TO postgres;

--
-- TOC entry 5415 (class 0 OID 0)
-- Dependencies: 226
-- Name: branches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.branches_id_seq OWNED BY public.branches.id;


--
-- TOC entry 227 (class 1259 OID 33019)
-- Name: budget_data; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.budget_data (
    month character varying(10) NOT NULL,
    budget bigint NOT NULL,
    actual bigint NOT NULL
);


ALTER TABLE public.budget_data OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 33025)
-- Name: cashflow_data; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cashflow_data (
    month character varying(10) NOT NULL,
    income bigint NOT NULL,
    expense bigint NOT NULL,
    profit bigint NOT NULL
);


ALTER TABLE public.cashflow_data OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 33032)
-- Name: channel_discussions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.channel_discussions (
    id integer NOT NULL,
    channel_id integer NOT NULL,
    created_by_user_id integer NOT NULL,
    title character varying(200) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    approved_by_user_id integer,
    approved_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.channel_discussions OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 33045)
-- Name: channel_discussions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.channel_discussions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.channel_discussions_id_seq OWNER TO postgres;

--
-- TOC entry 5416 (class 0 OID 0)
-- Dependencies: 230
-- Name: channel_discussions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.channel_discussions_id_seq OWNED BY public.channel_discussions.id;


--
-- TOC entry 231 (class 1259 OID 33046)
-- Name: channel_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.channel_messages (
    id integer NOT NULL,
    discussion_id integer NOT NULL,
    sender_id integer NOT NULL,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.channel_messages OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 33057)
-- Name: channel_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.channel_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.channel_messages_id_seq OWNER TO postgres;

--
-- TOC entry 5417 (class 0 OID 0)
-- Dependencies: 232
-- Name: channel_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.channel_messages_id_seq OWNED BY public.channel_messages.id;


--
-- TOC entry 233 (class 1259 OID 33058)
-- Name: channels; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.channels (
    id integer NOT NULL,
    channel_type character varying(20) NOT NULL,
    branch_id integer,
    name character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.channels OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 33066)
-- Name: channels_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.channels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.channels_id_seq OWNER TO postgres;

--
-- TOC entry 5418 (class 0 OID 0)
-- Dependencies: 234
-- Name: channels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.channels_id_seq OWNED BY public.channels.id;


--
-- TOC entry 235 (class 1259 OID 33067)
-- Name: chat_conversation_participants; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_conversation_participants (
    conversation_id integer NOT NULL,
    user_id integer NOT NULL
);


ALTER TABLE public.chat_conversation_participants OWNER TO postgres;

--
-- TOC entry 236 (class 1259 OID 33072)
-- Name: chat_conversations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_conversations (
    id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.chat_conversations OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 33080)
-- Name: chat_conversations_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.chat_conversations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_conversations_id_seq OWNER TO postgres;

--
-- TOC entry 5419 (class 0 OID 0)
-- Dependencies: 237
-- Name: chat_conversations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.chat_conversations_id_seq OWNED BY public.chat_conversations.id;


--
-- TOC entry 238 (class 1259 OID 33081)
-- Name: chat_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_messages (
    id integer NOT NULL,
    conversation_id integer NOT NULL,
    sender_id integer NOT NULL,
    content text NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    seen_at timestamp without time zone
);


ALTER TABLE public.chat_messages OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 33094)
-- Name: chat_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.chat_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_messages_id_seq OWNER TO postgres;

--
-- TOC entry 5420 (class 0 OID 0)
-- Dependencies: 239
-- Name: chat_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.chat_messages_id_seq OWNED BY public.chat_messages.id;


--
-- TOC entry 240 (class 1259 OID 33095)
-- Name: deliveries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.deliveries (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    vendor character varying(100),
    items text NOT NULL,
    qty character varying(20),
    eta date,
    courier character varying(50),
    status character varying(30),
    created_by_user_id integer,
    branch_id integer
);


ALTER TABLE public.deliveries OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 33103)
-- Name: deliveries_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.deliveries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.deliveries_id_seq OWNER TO postgres;

--
-- TOC entry 5421 (class 0 OID 0)
-- Dependencies: 241
-- Name: deliveries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.deliveries_id_seq OWNED BY public.deliveries.id;


--
-- TOC entry 242 (class 1259 OID 33104)
-- Name: disbursements; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.disbursements (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    requested_by character varying(100) NOT NULL,
    dept character varying(50) NOT NULL,
    purpose text NOT NULL,
    amount bigint NOT NULL,
    date_requested date NOT NULL,
    date_disbursed date,
    status character varying(20) NOT NULL,
    category character varying(50) NOT NULL,
    account character varying(50),
    created_by_user_id integer,
    branch_id integer,
    approved_by_user_id integer,
    approved_at timestamp without time zone,
    incoming_request_id integer
);


ALTER TABLE public.disbursements OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 33118)
-- Name: disbursements_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.disbursements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.disbursements_id_seq OWNER TO postgres;

--
-- TOC entry 5422 (class 0 OID 0)
-- Dependencies: 243
-- Name: disbursements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.disbursements_id_seq OWNED BY public.disbursements.id;


--
-- TOC entry 244 (class 1259 OID 33119)
-- Name: discussion_read_states; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.discussion_read_states (
    user_id integer NOT NULL,
    discussion_id integer NOT NULL,
    last_read_message_id integer,
    last_read_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.discussion_read_states OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 33126)
-- Name: edit_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.edit_requests (
    id integer NOT NULL,
    table_name character varying(50) NOT NULL,
    record_id integer NOT NULL,
    requested_by integer NOT NULL,
    requester_name character varying(100) NOT NULL,
    proposed_data jsonb NOT NULL,
    original_data jsonb NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    reviewed_by integer,
    reviewed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.edit_requests OWNER TO postgres;

--
-- TOC entry 246 (class 1259 OID 33142)
-- Name: edit_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.edit_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.edit_requests_id_seq OWNER TO postgres;

--
-- TOC entry 5423 (class 0 OID 0)
-- Dependencies: 246
-- Name: edit_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.edit_requests_id_seq OWNED BY public.edit_requests.id;


--
-- TOC entry 247 (class 1259 OID 33143)
-- Name: expense_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expense_categories (
    category character varying(50) NOT NULL,
    amount bigint NOT NULL,
    percentage numeric(5,2) NOT NULL
);


ALTER TABLE public.expense_categories OWNER TO postgres;

--
-- TOC entry 248 (class 1259 OID 33149)
-- Name: incoming_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.incoming_requests (
    id integer NOT NULL,
    module character varying(50) NOT NULL,
    ref character varying(100),
    request_data jsonb NOT NULL,
    branch_id integer,
    submitted_by_user_id integer NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    review_note text,
    reviewed_by_user_id integer,
    reviewed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.incoming_requests OWNER TO postgres;

--
-- TOC entry 249 (class 1259 OID 33162)
-- Name: incoming_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.incoming_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.incoming_requests_id_seq OWNER TO postgres;

--
-- TOC entry 5424 (class 0 OID 0)
-- Dependencies: 249
-- Name: incoming_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.incoming_requests_id_seq OWNED BY public.incoming_requests.id;


--
-- TOC entry 250 (class 1259 OID 33163)
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.invoice_items (
    id integer NOT NULL,
    invoice_id integer,
    description text NOT NULL,
    quantity integer NOT NULL,
    unit_price bigint NOT NULL,
    total bigint NOT NULL
);


ALTER TABLE public.invoice_items OWNER TO postgres;

--
-- TOC entry 251 (class 1259 OID 33173)
-- Name: invoice_items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.invoice_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.invoice_items_id_seq OWNER TO postgres;

--
-- TOC entry 5425 (class 0 OID 0)
-- Dependencies: 251
-- Name: invoice_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.invoice_items_id_seq OWNED BY public.invoice_items.id;


--
-- TOC entry 252 (class 1259 OID 33174)
-- Name: invoices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.invoices (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    client character varying(100) NOT NULL,
    address text NOT NULL,
    subtotal bigint NOT NULL,
    tax bigint NOT NULL,
    total bigint NOT NULL,
    issue_date date NOT NULL,
    due_date date NOT NULL,
    paid_date date,
    status character varying(20) NOT NULL,
    payment_method character varying(50),
    created_by_user_id integer,
    branch_id integer
);


ALTER TABLE public.invoices OWNER TO postgres;

--
-- TOC entry 253 (class 1259 OID 33189)
-- Name: invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.invoices_id_seq OWNER TO postgres;

--
-- TOC entry 5426 (class 0 OID 0)
-- Dependencies: 253
-- Name: invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;


--
-- TOC entry 254 (class 1259 OID 33190)
-- Name: logistics_status_log; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.logistics_status_log (
    id integer NOT NULL,
    table_name character varying(50) NOT NULL,
    record_id integer NOT NULL,
    status character varying(50) NOT NULL,
    processed_by integer NOT NULL,
    processed_name character varying(100) NOT NULL,
    processed_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.logistics_status_log OWNER TO postgres;

--
-- TOC entry 255 (class 1259 OID 33201)
-- Name: logistics_status_log_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.logistics_status_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.logistics_status_log_id_seq OWNER TO postgres;

--
-- TOC entry 5427 (class 0 OID 0)
-- Dependencies: 255
-- Name: logistics_status_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.logistics_status_log_id_seq OWNED BY public.logistics_status_log.id;


--
-- TOC entry 256 (class 1259 OID 33202)
-- Name: logistics_summary; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.logistics_summary (
    week character varying(5) NOT NULL,
    incoming integer NOT NULL,
    outgoing integer NOT NULL
);


ALTER TABLE public.logistics_summary OWNER TO postgres;

--
-- TOC entry 257 (class 1259 OID 33208)
-- Name: material_request_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.material_request_items (
    id integer NOT NULL,
    request_id integer,
    name character varying(100),
    qty integer,
    unit character varying(20)
);


ALTER TABLE public.material_request_items OWNER TO postgres;

--
-- TOC entry 258 (class 1259 OID 33212)
-- Name: material_request_items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.material_request_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.material_request_items_id_seq OWNER TO postgres;

--
-- TOC entry 5428 (class 0 OID 0)
-- Dependencies: 258
-- Name: material_request_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.material_request_items_id_seq OWNED BY public.material_request_items.id;


--
-- TOC entry 259 (class 1259 OID 33213)
-- Name: material_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.material_requests (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    requested_by character varying(100),
    dept character varying(50),
    total_est character varying(20),
    date_requested date,
    date_needed date,
    status character varying(100),
    approved_by character varying(100),
    priority character varying(20),
    estimated_cost numeric(15,2),
    created_by_user_id integer,
    branch_id integer,
    request_type character varying(20),
    from_branch integer,
    to_branch integer,
    from_branch_label character varying(100),
    to_branch_label character varying(100),
    note text,
    approved_by_user_id integer,
    approved_at timestamp without time zone,
    incoming_request_id integer,
    payment_mode character varying(50),
    payment_details jsonb,
    terms_accepted boolean DEFAULT false NOT NULL
);


ALTER TABLE public.material_requests OWNER TO postgres;

--
-- TOC entry 260 (class 1259 OID 33220)
-- Name: material_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.material_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.material_requests_id_seq OWNER TO postgres;

--
-- TOC entry 5429 (class 0 OID 0)
-- Dependencies: 260
-- Name: material_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.material_requests_id_seq OWNED BY public.material_requests.id;


--
-- TOC entry 261 (class 1259 OID 33221)
-- Name: module_cards; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.module_cards (
    id integer NOT NULL,
    path character varying(100) NOT NULL,
    label character varying(50) NOT NULL,
    icon character varying(50),
    color character varying(20),
    value character varying(20),
    sub text,
    trend character varying(10),
    up boolean
);


ALTER TABLE public.module_cards OWNER TO postgres;

--
-- TOC entry 262 (class 1259 OID 33229)
-- Name: module_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.module_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.module_cards_id_seq OWNER TO postgres;

--
-- TOC entry 5430 (class 0 OID 0)
-- Dependencies: 262
-- Name: module_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.module_cards_id_seq OWNED BY public.module_cards.id;


--
-- TOC entry 263 (class 1259 OID 33230)
-- Name: orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    platform character varying(50),
    vendor character varying(100),
    items text NOT NULL,
    qty integer NOT NULL,
    unit character varying(20),
    total_cost bigint NOT NULL,
    order_date date NOT NULL,
    est_delivery date,
    status character varying(30),
    tracking character varying(50),
    created_by_user_id integer,
    branch_id integer
);


ALTER TABLE public.orders OWNER TO postgres;

--
-- TOC entry 264 (class 1259 OID 33241)
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.orders_id_seq OWNER TO postgres;

--
-- TOC entry 5431 (class 0 OID 0)
-- Dependencies: 264
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- TOC entry 265 (class 1259 OID 33242)
-- Name: recent_activities; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.recent_activities (
    id integer NOT NULL,
    type character varying(50) NOT NULL,
    ref character varying(20) NOT NULL,
    description text NOT NULL,
    status character varying(20) NOT NULL,
    "time" character varying(20) NOT NULL
);


ALTER TABLE public.recent_activities OWNER TO postgres;

--
-- TOC entry 266 (class 1259 OID 33253)
-- Name: recent_activities_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.recent_activities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.recent_activities_id_seq OWNER TO postgres;

--
-- TOC entry 5432 (class 0 OID 0)
-- Dependencies: 266
-- Name: recent_activities_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.recent_activities_id_seq OWNED BY public.recent_activities.id;


--
-- TOC entry 267 (class 1259 OID 33254)
-- Name: revenue_data; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.revenue_data (
    month character varying(10) NOT NULL,
    revenue bigint NOT NULL,
    expense bigint NOT NULL
);


ALTER TABLE public.revenue_data OWNER TO postgres;

--
-- TOC entry 268 (class 1259 OID 33260)
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    role_name character varying(50) NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- TOC entry 269 (class 1259 OID 33268)
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.roles_id_seq OWNER TO postgres;

--
-- TOC entry 5433 (class 0 OID 0)
-- Dependencies: 269
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- TOC entry 270 (class 1259 OID 33269)
-- Name: shipments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.shipments (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    client character varying(100),
    items text NOT NULL,
    qty character varying(20),
    destination text,
    carrier character varying(50),
    weight character varying(20),
    scheduled_date date,
    delivered_date date,
    status character varying(20),
    tracking character varying(50),
    driver character varying(50),
    vehicle character varying(20),
    value character varying(20),
    created_by_user_id integer,
    branch_id integer,
    ship_type character varying(20),
    lalamove_link text,
    bus_company character varying(100),
    bus_number character varying(50),
    shipping_number character varying(100),
    conductor_phone character varying(30),
    to_branch_id integer
);


ALTER TABLE public.shipments OWNER TO postgres;

--
-- TOC entry 271 (class 1259 OID 33277)
-- Name: shipments_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.shipments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.shipments_id_seq OWNER TO postgres;

--
-- TOC entry 5434 (class 0 OID 0)
-- Dependencies: 271
-- Name: shipments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.shipments_id_seq OWNED BY public.shipments.id;


--
-- TOC entry 272 (class 1259 OID 33278)
-- Name: stocks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.stocks (
    id integer NOT NULL,
    sku character varying(20) NOT NULL,
    name character varying(100) NOT NULL,
    category character varying(50),
    qty integer NOT NULL,
    unit character varying(20),
    min_qty integer,
    location character varying(50),
    last_updated date,
    status character varying(20),
    branch_id integer,
    created_by_user_id integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    branch_key character varying(20),
    prepared_by_label character varying(200),
    prepared_by_email character varying(200),
    last_modified_by_user_id integer
);


ALTER TABLE public.stocks OWNER TO postgres;

--
-- TOC entry 273 (class 1259 OID 33291)
-- Name: stocks_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.stocks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.stocks_id_seq OWNER TO postgres;

--
-- TOC entry 5435 (class 0 OID 0)
-- Dependencies: 273
-- Name: stocks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.stocks_id_seq OWNED BY public.stocks.id;


--
-- TOC entry 274 (class 1259 OID 33292)
-- Name: transactions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transactions (
    id integer NOT NULL,
    ref character varying(20) NOT NULL,
    date date NOT NULL,
    description text NOT NULL,
    category character varying(50) NOT NULL,
    type character varying(20) NOT NULL,
    amount bigint NOT NULL,
    status character varying(20) NOT NULL,
    created_by_user_id integer,
    branch_id integer
);


ALTER TABLE public.transactions OWNER TO postgres;

--
-- TOC entry 275 (class 1259 OID 33305)
-- Name: transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.transactions_id_seq OWNER TO postgres;

--
-- TOC entry 5436 (class 0 OID 0)
-- Dependencies: 275
-- Name: transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;


--
-- TOC entry 276 (class 1259 OID 33306)
-- Name: user_branches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_branches (
    user_id integer NOT NULL,
    branch_id integer NOT NULL
);


ALTER TABLE public.user_branches OWNER TO postgres;

--
-- TOC entry 5009 (class 2604 OID 33311)
-- Name: account_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_requests ALTER COLUMN id SET DEFAULT nextval('public.account_requests_id_seq'::regclass);


--
-- TOC entry 5012 (class 2604 OID 33312)
-- Name: alerts id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alerts ALTER COLUMN id SET DEFAULT nextval('public.alerts_id_seq'::regclass);


--
-- TOC entry 5013 (class 2604 OID 33313)
-- Name: app_users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users ALTER COLUMN id SET DEFAULT nextval('public.app_users_id_seq'::regclass);


--
-- TOC entry 5018 (class 2604 OID 33314)
-- Name: branches id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.branches ALTER COLUMN id SET DEFAULT nextval('public.branches_id_seq'::regclass);


--
-- TOC entry 5021 (class 2604 OID 33315)
-- Name: channel_discussions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_discussions ALTER COLUMN id SET DEFAULT nextval('public.channel_discussions_id_seq'::regclass);


--
-- TOC entry 5025 (class 2604 OID 33316)
-- Name: channel_messages id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_messages ALTER COLUMN id SET DEFAULT nextval('public.channel_messages_id_seq'::regclass);


--
-- TOC entry 5027 (class 2604 OID 33317)
-- Name: channels id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channels ALTER COLUMN id SET DEFAULT nextval('public.channels_id_seq'::regclass);


--
-- TOC entry 5029 (class 2604 OID 33318)
-- Name: chat_conversations id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversations ALTER COLUMN id SET DEFAULT nextval('public.chat_conversations_id_seq'::regclass);


--
-- TOC entry 5032 (class 2604 OID 33319)
-- Name: chat_messages id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages ALTER COLUMN id SET DEFAULT nextval('public.chat_messages_id_seq'::regclass);


--
-- TOC entry 5035 (class 2604 OID 33320)
-- Name: deliveries id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries ALTER COLUMN id SET DEFAULT nextval('public.deliveries_id_seq'::regclass);


--
-- TOC entry 5036 (class 2604 OID 33321)
-- Name: disbursements id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements ALTER COLUMN id SET DEFAULT nextval('public.disbursements_id_seq'::regclass);


--
-- TOC entry 5038 (class 2604 OID 33322)
-- Name: edit_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.edit_requests ALTER COLUMN id SET DEFAULT nextval('public.edit_requests_id_seq'::regclass);


--
-- TOC entry 5041 (class 2604 OID 33323)
-- Name: incoming_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.incoming_requests ALTER COLUMN id SET DEFAULT nextval('public.incoming_requests_id_seq'::regclass);


--
-- TOC entry 5044 (class 2604 OID 33324)
-- Name: invoice_items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items ALTER COLUMN id SET DEFAULT nextval('public.invoice_items_id_seq'::regclass);


--
-- TOC entry 5045 (class 2604 OID 33325)
-- Name: invoices id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);


--
-- TOC entry 5046 (class 2604 OID 33326)
-- Name: logistics_status_log id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.logistics_status_log ALTER COLUMN id SET DEFAULT nextval('public.logistics_status_log_id_seq'::regclass);


--
-- TOC entry 5048 (class 2604 OID 33327)
-- Name: material_request_items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_request_items ALTER COLUMN id SET DEFAULT nextval('public.material_request_items_id_seq'::regclass);


--
-- TOC entry 5049 (class 2604 OID 33328)
-- Name: material_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests ALTER COLUMN id SET DEFAULT nextval('public.material_requests_id_seq'::regclass);


--
-- TOC entry 5051 (class 2604 OID 33329)
-- Name: module_cards id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.module_cards ALTER COLUMN id SET DEFAULT nextval('public.module_cards_id_seq'::regclass);


--
-- TOC entry 5052 (class 2604 OID 33330)
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- TOC entry 5053 (class 2604 OID 33331)
-- Name: recent_activities id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recent_activities ALTER COLUMN id SET DEFAULT nextval('public.recent_activities_id_seq'::regclass);


--
-- TOC entry 5054 (class 2604 OID 33332)
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- TOC entry 5056 (class 2604 OID 33333)
-- Name: shipments id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.shipments ALTER COLUMN id SET DEFAULT nextval('public.shipments_id_seq'::regclass);


--
-- TOC entry 5057 (class 2604 OID 33334)
-- Name: stocks id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stocks ALTER COLUMN id SET DEFAULT nextval('public.stocks_id_seq'::regclass);


--
-- TOC entry 5060 (class 2604 OID 33335)
-- Name: transactions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions ALTER COLUMN id SET DEFAULT nextval('public.transactions_id_seq'::regclass);


--
-- TOC entry 5349 (class 0 OID 32972)
-- Dependencies: 219
-- Data for Name: account_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.account_requests (id, username, email, requested_role_id, requested_branch_id, reason, status, reviewed_by, reviewed_at, created_at) FROM stdin;
\.


--
-- TOC entry 5351 (class 0 OID 32985)
-- Dependencies: 221
-- Data for Name: alerts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.alerts (id, icon, color, message, link) FROM stdin;
\.


--
-- TOC entry 5353 (class 0 OID 32993)
-- Dependencies: 223
-- Data for Name: app_users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.app_users (id, username, email, password_hash, role_id, is_active, failed_login_attempts, locked_until, last_login, created_by, created_at, updated_at) FROM stdin;
9	NestorLozano	otitpaoxnimda@gmail.com	$2b$12$/Tar.iSBpSH6vToPeIkZMupfiZHgBpMIylO1nRw8SPWxm.JtSFhXu	2	t	0	\N	2026-03-13 13:48:35.066381	1	2026-03-12 14:30:54.065872	2026-03-12 14:42:39.987686
5	Harry	niloharryb07@gmail.com	$2b$12$EVlDnurPoBkLDiNjBTSbQ.HpJeC6.NH8OT40PdAJkvETvIcQHLwVu	2	f	0	\N	2026-03-13 13:40:29.714108	\N	2026-03-12 11:32:28.777571	2026-03-13 13:49:44.811895
12	Pabida	pabida123@gmail.com	$2b$12$ipmb6e3oaOfDN.gpIHzS8OnwlKCrvNTLAaG6rvH19.HnOuPun2Ecm	2	t	0	\N	2026-03-17 09:51:12.62487	1	2026-03-17 09:43:46.452942	2026-03-17 09:49:53.61599
14	Juan	juan@gmail.com	$2b$12$AvAb9ZksLiIDzDozsZ7BJeODgPQ2UAz9Og77oZmLELzKB.2xrSxIK	2	t	0	\N	2026-03-28 12:20:47.771807	1	2026-03-28 12:20:12.886669	2026-03-28 12:20:12.886669
15	Lancer Johndrix	lancerdimal@dekasales.ph	$2b$12$ktfUgG./uoiPN7yUqh5DJe3J5WyMQasP4kPU4PLuVGQFwgjGWg/kC	2	t	0	\N	2026-03-28 14:06:07.192484	1	2026-03-28 14:05:50.386355	2026-03-28 14:05:50.386355
16	Kurt Bryan	harrynilo@gmail.com	$2b$12$yskOSrxwsrPt2QbG4tLtvOdwzJfJlpcFpNdPzJO4pCXCsYf5V6MVy	2	f	0	\N	2026-04-15 17:28:00.512234	1	2026-04-15 17:27:38.06655	2026-04-15 17:28:54.963168
17	Harry Pogi	harrypogi@gmail.com	$2b$12$rH1eTuz6PJ9R1yittvQrp.80gOCuUVMpn6TkmRobgV742a6VDvEDa	2	t	0	\N	2026-04-16 13:30:33.905635	1	2026-04-15 17:30:32.796254	2026-04-15 17:30:32.796254
13	newver	newver@gmail.com	$2b$12$knX8W/08rbVjpFdSPbELiuWCSM7hOKFAqbCFAmdmCguX./NT7NehK	2	t	0	\N	2026-04-10 12:08:32.460774	1	2026-03-26 14:16:33.64872	2026-03-26 14:16:33.64872
18	Tito Pao - Fan #1	harryfan@gmail.com	$2b$12$j6t9VhbE3kf2qSrjK0Kum../Ehg16tN8NVKQLomwmisSFU6LCYhTq	2	t	0	\N	2026-04-16 16:33:44.882079	1	2026-04-15 17:47:19.715276	2026-04-15 17:47:19.715276
10	Akira	akiraashimizu21@gmail.com	$2b$12$XjB.XDE62GvzR67D.eI.SOg4QAhe8Jqd0pbC513xXKKzcUpj5VjT6	2	t	5	2026-04-13 22:30:43.022	2026-03-17 09:18:10.503999	1	2026-03-17 09:14:11.588501	2026-03-17 09:14:22.80936
8	Fritz	ffdialogo@gmail.com	$2b$12$/ukoFmJiuooX9Aqj09S3C.s8x2cL1eYTxS8j7PXyHbmqJfkn13Kq.	2	t	0	\N	2026-04-15 14:32:36.390618	1	2026-03-12 14:28:47.395662	2026-03-17 09:12:23.657893
1	admin	kurtbryancruz20@gmail.com	$2b$12$zi6ikK.dBu8sa4Go4rGPHe632FzlC1GqSCu/0IFw78HdxHmvRK7aS	1	t	0	\N	2026-04-18 16:17:34.279574	\N	2026-03-12 10:41:08.814943	2026-03-12 10:41:08.814943
11	Lancer	lancer@gmail.com	$2b$12$MgXeqnOoNnGPG038yfrMQOw2wiPvlmetGBdw1WyMPjIIGPIp6sZO6	1	t	0	\N	2026-04-18 16:22:12.493347	1	2026-03-17 09:17:51.951506	2026-04-18 16:21:56.892325
\.


--
-- TOC entry 5355 (class 0 OID 33008)
-- Dependencies: 225
-- Data for Name: branches; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.branches (id, branch_code, branch_name, address, city, is_active, created_at) FROM stdin;
1	BR-001	Makati Branch	Gen. G. Del Pilar St, Makati City, Metro Manila	Makati	t	2026-03-12 13:50:53.923943
2	BR-002	Bacolod Branch	Alijis Road, Lot 20 Block 2 Lacson Extension, Bacolod, Negros Occidental	Bacolod	t	2026-03-12 13:50:53.923943
3	BR-003	Palawan Branch	Palawan	Palawan	t	2026-03-12 13:50:53.923943
4	BR-004	Iloilo Branch	El 98 St, Taft North, Iloilo City, 5000 Iloilo	Iloilo	t	2026-03-12 13:50:53.923943
\.


--
-- TOC entry 5357 (class 0 OID 33019)
-- Dependencies: 227
-- Data for Name: budget_data; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.budget_data (month, budget, actual) FROM stdin;
\.


--
-- TOC entry 5358 (class 0 OID 33025)
-- Dependencies: 228
-- Data for Name: cashflow_data; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cashflow_data (month, income, expense, profit) FROM stdin;
\.


--
-- TOC entry 5359 (class 0 OID 33032)
-- Dependencies: 229
-- Data for Name: channel_discussions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.channel_discussions (id, channel_id, created_by_user_id, title, status, approved_by_user_id, approved_at, created_at, updated_at) FROM stdin;
4	2	1	GM Dialogo vs GM Harry	approved	1	2026-04-15 19:25:47.11	2026-04-15 19:25:47.110913	2026-04-15 19:28:02.869778
3	3	1	GM Dialogo	approved	1	2026-04-15 17:46:03.281	2026-04-15 17:46:03.281921	2026-04-15 19:49:34.842485
2	2	1	Pogi ba si Tito Pao ?	approved	1	2026-04-15 17:31:33.881	2026-04-15 17:31:33.881981	2026-04-16 13:46:15.735145
\.


--
-- TOC entry 5361 (class 0 OID 33046)
-- Dependencies: 231
-- Data for Name: channel_messages; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.channel_messages (id, discussion_id, sender_id, content, created_at) FROM stdin;
1	2	17	Malamang pogi yan si Tito Pao	2026-04-15 17:31:59.525025
2	2	18	syempre, Harry Nilo ba naman pangalan e	2026-04-15 17:49:03.572958
3	2	1	Tanong pa ba yan	2026-04-15 19:06:25.506022
4	2	18	.	2026-04-15 19:12:48.239559
5	2	18	oy	2026-04-15 19:23:03.610681
6	4	1	fritz dialogo GM elo 4000	2026-04-15 19:26:27.022355
7	4	18	basag si tito pao	2026-04-15 19:26:37.381512
8	4	1	fein	2026-04-15 19:26:54.325243
9	4	17	gg kay dialogo	2026-04-15 19:28:02.856404
10	3	1	hi	2026-04-15 19:49:34.829852
11	2	17	harry chad	2026-04-16 13:46:15.733094
\.


--
-- TOC entry 5363 (class 0 OID 33058)
-- Dependencies: 233
-- Data for Name: channels; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.channels (id, channel_type, branch_id, name, created_at) FROM stdin;
1	all	\N	All Chat	2026-04-15 16:47:38.566057
2	branch	1	Makati Branch Channel	2026-04-15 16:47:38.566057
3	branch	2	Bacolod Branch Channel	2026-04-15 16:47:38.566057
4	branch	3	Palawan Branch Channel	2026-04-15 16:47:38.566057
5	branch	4	Iloilo Branch Channel	2026-04-15 16:47:38.566057
\.


--
-- TOC entry 5365 (class 0 OID 33067)
-- Dependencies: 235
-- Data for Name: chat_conversation_participants; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.chat_conversation_participants (conversation_id, user_id) FROM stdin;
1	1
1	11
2	8
2	11
3	11
3	10
4	8
4	1
5	8
5	13
6	1
6	18
\.


--
-- TOC entry 5366 (class 0 OID 33072)
-- Dependencies: 236
-- Data for Name: chat_conversations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.chat_conversations (id, created_at, updated_at) FROM stdin;
3	2026-04-10 19:30:55.998838	2026-04-10 19:30:55.998838
1	2026-04-10 11:58:18.230329	2026-04-10 19:47:47.512476
5	2026-04-10 20:24:01.107932	2026-04-10 20:24:07.2475
2	2026-04-10 19:02:26.885132	2026-04-10 20:24:36.149513
4	2026-04-10 19:31:08.441861	2026-04-15 14:35:27.310224
6	2026-04-15 17:55:01.552713	2026-04-15 17:55:35.256626
\.


--
-- TOC entry 5368 (class 0 OID 33081)
-- Dependencies: 238
-- Data for Name: chat_messages; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.chat_messages (id, conversation_id, sender_id, content, is_read, created_at, seen_at) FROM stdin;
32	5	8	hello	f	2026-04-10 20:24:07.172323	\N
15	4	1	d	t	2026-04-10 19:47:52.432623	2026-04-10 19:58:21.218003
4	2	11	yo	t	2026-04-10 19:12:53.349138	2026-04-10 19:58:22.408737
5	2	11	bro	t	2026-04-10 19:15:21.890229	2026-04-10 19:58:22.408737
8	2	11	hoy	t	2026-04-10 19:27:31.327366	2026-04-10 19:58:22.408737
2	1	1	hello pre	t	2026-04-10 18:36:30.374412	2026-04-10 19:58:29.736147
14	1	1	d	t	2026-04-10 19:47:47.472084	2026-04-10 19:58:29.736147
3	2	8	d	t	2026-04-10 19:12:27.838074	2026-04-10 20:00:05.207359
6	2	8	wthhh	t	2026-04-10 19:15:32.012801	2026-04-10 20:00:05.207359
7	2	8	hi	t	2026-04-10 19:15:58.372445	2026-04-10 20:00:05.207359
9	2	8	hello	t	2026-04-10 19:28:03.981297	2026-04-10 20:00:05.207359
10	2	8	pre	t	2026-04-10 19:28:06.366377	2026-04-10 20:00:05.207359
11	2	8	pre	t	2026-04-10 19:28:20.168325	2026-04-10 20:00:05.207359
12	2	8	pre	t	2026-04-10 19:28:39.609262	2026-04-10 20:00:05.207359
16	2	8	hi	t	2026-04-10 19:59:53.876062	2026-04-10 20:00:05.207359
17	2	11	hi	t	2026-04-10 20:02:22.390133	2026-04-10 20:05:56.751473
18	2	11	heu	t	2026-04-10 20:06:07.765287	2026-04-10 20:07:07.958505
13	4	8	hi admin	t	2026-04-10 19:31:14.043423	2026-04-10 20:08:10.052807
1	1	11	hi	t	2026-04-10 12:38:41.289728	2026-04-10 20:08:35.366133
25	2	11	hoy	t	2026-04-10 20:08:47.97675	2026-04-10 20:08:55.772648
26	2	11	seen ka	t	2026-04-10 20:08:51.174311	2026-04-10 20:08:55.772648
27	2	8	hoy	t	2026-04-10 20:18:12.275371	2026-04-10 20:18:12.453849
28	2	8	seek ka	t	2026-04-10 20:18:18.372601	2026-04-10 20:18:18.424555
29	2	11	seen	t	2026-04-10 20:18:24.500725	2026-04-10 20:22:53.025062
30	2	11	hello	t	2026-04-10 20:23:10.817639	2026-04-10 20:23:10.87197
31	2	11	hoy mag seen ka	t	2026-04-10 20:23:25.55863	2026-04-10 20:23:33.652046
33	2	11	hello	t	2026-04-10 20:24:30.3894	2026-04-10 20:24:38.108653
34	2	11	d	t	2026-04-10 20:24:33.086433	2026-04-10 20:24:38.108653
35	2	11	d	t	2026-04-10 20:24:33.272568	2026-04-10 20:24:38.108653
36	2	11	d	t	2026-04-10 20:24:33.434105	2026-04-10 20:24:38.108653
37	2	11	d	t	2026-04-10 20:24:33.592192	2026-04-10 20:24:38.108653
38	2	11	d	t	2026-04-10 20:24:33.755094	2026-04-10 20:24:38.108653
39	2	11	g	t	2026-04-10 20:24:34.162923	2026-04-10 20:24:38.108653
40	2	11	g	t	2026-04-10 20:24:34.353726	2026-04-10 20:24:38.108653
41	2	11	dg	t	2026-04-10 20:24:34.749861	2026-04-10 20:24:38.108653
42	2	11	h	t	2026-04-10 20:24:35.10432	2026-04-10 20:24:38.108653
43	2	11	b	t	2026-04-10 20:24:35.72033	2026-04-10 20:24:38.108653
44	2	11	d	t	2026-04-10 20:24:36.108558	2026-04-10 20:24:38.108653
19	4	1	d	t	2026-04-10 20:08:12.737338	2026-04-10 20:08:20.799086
20	4	1	d	t	2026-04-10 20:08:13.034006	2026-04-10 20:08:20.799086
21	4	1	f	t	2026-04-10 20:08:13.277862	2026-04-10 20:08:20.799086
22	4	1	g	t	2026-04-10 20:08:13.488734	2026-04-10 20:08:20.799086
23	4	1	hg	t	2026-04-10 20:08:13.70746	2026-04-10 20:08:20.799086
24	4	1	as	t	2026-04-10 20:08:14.854263	2026-04-10 20:08:20.799086
45	4	8	pre	t	2026-04-13 22:28:31.762364	2026-04-13 22:28:31.952259
46	4	8	hello	t	2026-04-15 14:35:18.412273	2026-04-15 14:35:18.530946
47	4	8	hello	t	2026-04-15 14:35:27.268804	2026-04-15 14:35:33.973864
48	6	1	hoy	t	2026-04-15 17:55:04.244831	2026-04-15 17:55:10.522087
49	6	18	hello	t	2026-04-15 17:55:35.243704	2026-04-15 17:55:35.259569
\.


--
-- TOC entry 5370 (class 0 OID 33095)
-- Dependencies: 240
-- Data for Name: deliveries; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.deliveries (id, ref, vendor, items, qty, eta, courier, status, created_by_user_id, branch_id) FROM stdin;
\.


--
-- TOC entry 5372 (class 0 OID 33104)
-- Dependencies: 242
-- Data for Name: disbursements; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.disbursements (id, ref, requested_by, dept, purpose, amount, date_requested, date_disbursed, status, category, account, created_by_user_id, branch_id, approved_by_user_id, approved_at, incoming_request_id) FROM stdin;
1	LO-2026-0001	Harry Nilo	Production	sdf	500	2026-03-16	\N	pending	Procurement	BFI-feat4tds	\N	\N	\N	\N	\N
2	LO-2026-0013	Nilo Harry	Maintenance	PC Repair	3000	2026-03-11	\N	pending	Operations	2024235325543	11	2	\N	\N	\N
3	MR-2026-3710	GM Harry	Production	Chess  Board (x5)	5000	2026-04-16	\N	pending	Procurement	\N	17	1	\N	\N	\N
4	MR-2026-2919	GM Harry1	Quality Control	liptint (x1000)	15000	2026-04-16	\N	pending	Procurement	\N	17	1	1	2026-04-16 14:47:08.056676	9
\.


--
-- TOC entry 5374 (class 0 OID 33119)
-- Dependencies: 244
-- Data for Name: discussion_read_states; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.discussion_read_states (user_id, discussion_id, last_read_message_id, last_read_at) FROM stdin;
18	4	9	2026-04-15 19:28:02.874716
1	2	5	2026-04-16 13:12:20.246249
1	4	9	2026-04-16 13:12:22.937625
17	4	9	2026-04-16 13:46:20.020459
17	2	11	2026-04-16 13:46:22.580226
1	3	10	2026-04-16 16:34:51.076624
18	2	11	2026-04-16 16:35:13.469134
11	3	10	2026-04-18 16:17:14.534121
\.


--
-- TOC entry 5375 (class 0 OID 33126)
-- Dependencies: 245
-- Data for Name: edit_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.edit_requests (id, table_name, record_id, requested_by, requester_name, proposed_data, original_data, status, reviewed_by, reviewed_at, created_at) FROM stdin;
3	material_requests	2	11	Lancer	{"dept": "Maintenance", "status": "approved", "priority": "low", "date_needed": "2026-04-08T16:00:00.000Z", "requested_by": "Olin Yrrah", "estimated_cost": "5000.00"}	{"dept": "Maintenance", "status": "pending", "priority": "low", "date_needed": "2026-04-08T16:00:00.000Z", "requested_by": "Olin Yrrah", "estimated_cost": "5000.00"}	approved	1	2026-03-17 09:35:18.916006	2026-03-17 09:25:06.308417
2	orders	2	11	Lancer	{"qty": 3, "ref": "LO-2026-0001", "unit": "5", "items": "diskripson", "status": "shipped", "vendor": "Bindor", "platform": "Shopee", "tracking": "sdfef33324r", "order_date": "2026-03-10T16:00:00.000Z", "total_cost": "500", "est_delivery": "2026-03-20T16:00:00.000Z"}	{"qty": 3, "ref": "LO-2026-0001", "unit": "5", "items": "diskripson", "status": "processing", "vendor": "Bindor", "platform": "Shopee", "tracking": "sdfef33324r", "order_date": "2026-03-10T16:00:00.000Z", "total_cost": "500", "est_delivery": "2026-03-20T16:00:00.000Z"}	approved	1	2026-03-17 09:35:23.620697	2026-03-17 09:21:53.521569
1	orders	2	11	Lancer	{"qty": 3, "ref": "LO-2026-0001", "unit": "5", "items": "diskripson", "status": "shipped", "vendor": "Bindor", "platform": "Shopee", "tracking": "sdfef33324r", "order_date": "2026-03-10T16:00:00.000Z", "total_cost": "500", "est_delivery": "2026-03-20T16:00:00.000Z"}	{"qty": 3, "ref": "LO-2026-0001", "unit": "5", "items": "diskripson", "status": "processing", "vendor": "Bindor", "platform": "Shopee", "tracking": "sdfef33324r", "order_date": "2026-03-10T16:00:00.000Z", "total_cost": "500", "est_delivery": "2026-03-20T16:00:00.000Z"}	approved	1	2026-03-17 09:35:24.073789	2026-03-17 09:21:51.755987
4	shipments	4	11	Lancer	{"qty": "10000", "ref": "LO-2026-0002", "items": "Face mask", "client": "Gerald Dialogs", "driver": "Frtiz", "status": "processing", "carrier": "Dialogo Express", "vehicle": "Hilux", "tracking": "23Fgw5u", "destination": "Addition Hills Dola Shop", "delivered_date": "", "scheduled_date": "2026-03-25T16:00:00.000Z"}	{"qty": "90", "ref": "LO-2026-0002", "items": "Face mask", "client": "Gerald Dialogs", "driver": "Frtiz", "status": "processing", "carrier": "Dialogo Express", "vehicle": "Hilux", "tracking": "23Fgw5u", "destination": "Addition Hills", "delivered_date": null, "scheduled_date": "2026-03-25T16:00:00.000Z"}	rejected	1	2026-03-17 09:36:34.020049	2026-03-17 09:36:12.440841
5	material_requests	3	12	Pabida	{"dept": "Quality Control", "status": "approved", "priority": "normal", "date_needed": "2026-03-23T16:00:00.000Z", "requested_by": "Pabida", "estimated_cost": "2000.00"}	{"dept": "Quality Control", "status": "pending", "priority": "normal", "date_needed": "2026-03-23T16:00:00.000Z", "requested_by": "Pabida", "estimated_cost": "2000.00"}	approved	1	2026-03-17 09:50:35.116667	2026-03-17 09:49:23.605509
6	material_requests	11	8	Fritz	{"dept": "Maintenance", "status": "approved", "priority": "high", "date_needed": "2026-04-23T16:00:00.000Z", "requested_by": "Nilo Harry", "estimated_cost": "6000.00"}	{"dept": "Maintenance", "status": "pending", "priority": "high", "date_needed": "2026-04-23T16:00:00.000Z", "requested_by": "Nilo Harry", "estimated_cost": "6000.00"}	approved	1	2026-04-13 22:20:14.771211	2026-04-13 22:20:03.338036
7	shipments	5	17	Harry Pogi	{"qty": "5", "ref": "LO-2026-0001", "items": "wrench1", "client": "Harry", "driver": "", "status": "processing", "carrier": "", "vehicle": "", "tracking": "", "destination": "", "delivered_date": "", "scheduled_date": "2026-04-23"}	{"qty": "5", "ref": "LO-2026-0001", "items": "wrench1", "client": "Harry", "driver": null, "status": "processing", "carrier": null, "vehicle": null, "tracking": null, "destination": null, "delivered_date": null, "scheduled_date": "2026-04-22T16:00:00.000Z"}	rejected	1	2026-04-16 13:43:12.99805	2026-04-16 13:33:55.931408
\.


--
-- TOC entry 5377 (class 0 OID 33143)
-- Dependencies: 247
-- Data for Name: expense_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_categories (category, amount, percentage) FROM stdin;
\.


--
-- TOC entry 5378 (class 0 OID 33149)
-- Dependencies: 248
-- Data for Name: incoming_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.incoming_requests (id, module, ref, request_data, branch_id, submitted_by_user_id, status, review_note, reviewed_by_user_id, reviewed_at, created_at) FROM stdin;
1	material_requests	MR-2026-8133	{"ref": "MR-2026-8133", "dept": "Production", "items": [{"qty": 1, "name": "Test 1", "unit": "pcs"}], "status": "pending", "priority": "urgent", "date_needed": "2026-03-29", "requested_by": "Lancer", "date_requested": "2026-03-28", "estimated_cost": 1000}	2	11	pending	\N	\N	\N	2026-03-28 12:13:09.665502
2	material_requests	MR-2026-2381	{"ref": "MR-2026-2381", "dept": "Maintenance", "items": [{"qty": 1, "name": "Test", "unit": "pcs"}], "status": "pending", "priority": "urgent", "date_needed": null, "requested_by": "Test ", "date_requested": "2026-03-28", "estimated_cost": 1000}	2	11	pending	\N	\N	\N	2026-03-28 12:18:09.031241
3	material_requests	MR-2026-7766	{"ref": "MR-2026-7766", "dept": "Procurement", "items": [{"qty": 1, "name": "Test 2", "unit": "pcs"}], "status": "pending", "priority": "urgent", "date_needed": null, "requested_by": "Test 2", "date_requested": "2026-03-28", "estimated_cost": 100}	4	14	approved	\N	1	2026-03-28 12:22:06.061601	2026-03-28 12:21:26.071517
4	material_requests	MR-2026-8180	{"ref": "MR-2026-8180", "dept": "Production", "items": [{"qty": 1, "name": "Test", "unit": "pcs"}, {"qty": 1, "name": "Test 2", "unit": "kg"}], "status": "pending", "priority": "high", "date_needed": "2026-03-29", "requested_by": "Lancer Johndrix Dimal", "date_requested": "2026-03-28", "estimated_cost": 2000}	1	15	approved	\N	1	2026-03-28 14:09:15.87772	2026-03-28 14:07:28.652824
5	material_requests	MR-2026-2399	{"ref": "MR-2026-2399", "dept": "Maintenance", "items": [{"qty": 1, "name": "ddd", "unit": "pcs"}], "status": "pending", "priority": "high", "date_needed": "2026-04-24", "request_type": "fund", "requested_by": "Nilo Harry", "date_requested": "2026-04-13", "estimated_cost": 6000}	1	8	approved	\N	1	2026-04-13 22:19:21.453986	2026-04-13 22:18:33.497849
6	material_requests	MR-2026-2956	{"ref": "MR-2026-2956", "dept": "Stock Transfer", "note": null, "items": [{"qty": 2, "name": "Wrench n", "unit": "pcs", "stock_id": 7}], "status": "pending", "priority": "normal", "to_branch": "2", "date_needed": null, "from_branch": "1", "request_type": "stock", "requested_by": "Harry Pogi (harrypogi@gmail.com)", "date_requested": "2026-04-15", "estimated_cost": null, "to_branch_label": "Bacolod Branch", "from_branch_label": "Makati Branch"}	1	17	approved	\N	1	2026-04-15 19:30:58.886179	2026-04-15 19:30:38.501263
7	fund_request	MR-2026-3710	{"ref": "MR-2026-3710", "dept": "Production", "items": [{"qty": 5, "name": "Chess  Board", "unit": "pcs"}], "status": "pending", "priority": "normal", "date_needed": "2026-04-23", "request_type": "fund", "requested_by": "GM Harry", "date_requested": "2026-04-16", "estimated_cost": 5000}	1	17	approved	\N	1	2026-04-16 14:14:30.890136	2026-04-16 14:14:08.327313
8	stock_transfer	MR-2026-8072	{"ref": "MR-2026-8072", "dept": "Stock Transfer", "note": null, "items": [{"qty": 1, "name": "Wrench n", "unit": "pcs", "stock_id": 7}], "priority": "normal", "to_branch": 4, "from_branch": 2, "request_type": "stock", "requested_by": "Harry Pogi", "date_requested": "2026-04-16", "to_branch_label": "Iloilo Branch", "from_branch_label": "Bacolod Branch", "material_request_id": 19}	1	17	approved	\N	1	2026-04-16 14:31:57.404266	2026-04-16 14:31:31.747221
9	fund_request	MR-2026-2919	{"ref": "MR-2026-2919", "dept": "Quality Control", "items": [{"qty": 1000, "name": "liptint", "unit": "pcs"}], "status": "pending", "priority": "urgent", "date_needed": "2026-04-17", "request_type": "fund", "requested_by": "GM Harry1", "date_requested": "2026-04-16", "estimated_cost": 15000}	1	17	approved	\N	1	2026-04-16 14:47:08.052382	2026-04-16 14:46:58.011643
\.


--
-- TOC entry 5380 (class 0 OID 33163)
-- Dependencies: 250
-- Data for Name: invoice_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.invoice_items (id, invoice_id, description, quantity, unit_price, total) FROM stdin;
1	1	dfdsfdsf	1	45	45
\.


--
-- TOC entry 5382 (class 0 OID 33174)
-- Dependencies: 252
-- Data for Name: invoices; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.invoices (id, ref, client, address, subtotal, tax, total, issue_date, due_date, paid_date, status, payment_method, created_by_user_id, branch_id) FROM stdin;
1	LO-2026-0001	Fritz Gerald Dialogo	addition hills	45	5	50	2026-03-10	2026-03-18	\N	unpaid	bank	\N	\N
\.


--
-- TOC entry 5384 (class 0 OID 33190)
-- Dependencies: 254
-- Data for Name: logistics_status_log; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.logistics_status_log (id, table_name, record_id, status, processed_by, processed_name, processed_at) FROM stdin;
\.


--
-- TOC entry 5386 (class 0 OID 33202)
-- Dependencies: 256
-- Data for Name: logistics_summary; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.logistics_summary (week, incoming, outgoing) FROM stdin;
\.


--
-- TOC entry 5387 (class 0 OID 33208)
-- Dependencies: 257
-- Data for Name: material_request_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.material_request_items (id, request_id, name, qty, unit) FROM stdin;
1	1	Ang pagmamahal ni admin <3	1	pcs
2	2	face mask ni fritz (ung gamit)	1	pcs
3	3	10pcs LAN Tester	500	pcs
4	4	Galvanized Steel 100pcs	1	pcs
5	5	Item 1 100pcs	1	pcs
6	5	item 2 50pcs	1	pcs
7	6	Cat5e	500	meters
8	6	LAN Tester	10	pcs
9	7	L Bow Tube	10	pcs
10	8	Hard Disk Drive 1TB	1	pcs
11	9	Test	1	pcs
12	10	Test	1	pcs
13	11	ddd	1	pcs
14	12	Wrench n	2	pcs
15	13	Wrench n	5	pcs
16	14	Wrench n	5	pcs
17	15	Wrench n	2	pcs
18	16	Wrench n	2	pcs
19	17	Wrench n	1	pcs
20	18	Chess  Board	5	pcs
21	19	Wrench n	1	pcs
22	20	liptint	1000	pcs
23	21	123	2	pcs
24	21	Computer 2	2	pcs
25	21	Computer	2	pcs
\.


--
-- TOC entry 5389 (class 0 OID 33213)
-- Dependencies: 259
-- Data for Name: material_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.material_requests (id, ref, requested_by, dept, total_est, date_requested, date_needed, status, approved_by, priority, estimated_cost, created_by_user_id, branch_id, request_type, from_branch, to_branch, from_branch_label, to_branch_label, note, approved_by_user_id, approved_at, incoming_request_id, payment_mode, payment_details, terms_accepted) FROM stdin;
1	MR-2026-5021	Harry Nilo	Engineering	\N	2026-03-13	2026-03-14	pending	\N	urgent	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
2	MR-2026-7382	Olin Yrrah	Maintenance	\N	2026-03-17	2026-04-08	approved	\N	low	5000.00	10	2	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
3	MR-2026-4914	Pabida	Quality Control	\N	2026-03-17	2026-03-23	approved	\N	normal	2000.00	12	4	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
4	MR-2026-5894	Kurt	Engineering	\N	2026-03-17	2026-03-26	pending	\N	high	500.00	12	4	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
5	MR-2026-6774	item1	Production	\N	2026-03-17	2026-03-20	pending	\N	urgent	600.00	12	4	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
6	MR-2026-4107	Pabida	Quality Control	\N	2026-03-17	2026-03-25	pending	\N	normal	2000.00	12	4	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
7	MR-2026-6539	Lancer	Maintenance	\N	2026-03-28	2026-04-20	pending	\N	high	2000.00	11	2	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
8	MR-2026-1732	Lancer	Maintenance	\N	2026-03-28	2026-03-29	pending	\N	high	1000.00	11	2	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
9	MR-2026-5107	Lancer	Maintenance	\N	2026-03-28	2026-03-29	pending	\N	urgent	1000.00	11	2	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
10	MR-2026-8578	lancer	Maintenance	\N	2026-03-28	2026-03-29	pending	\N	urgent	1000.00	11	2	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
11	MR-2026-2399	Nilo Harry	Maintenance	\N	2026-04-13	2026-04-23	approved	\N	high	6000.00	8	1	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
12	MR-2026-7925	admin (kurtbryancruz20@gmail.com)	Stock Transfer	\N	2026-04-15	\N	pending	\N	normal	\N	1	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
13	MR-2026-6358	admin (kurtbryancruz20@gmail.com)	Stock Transfer	\N	2026-04-15	\N	pending	\N	high	\N	1	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
14	MR-2026-9836	admin (kurtbryancruz20@gmail.com)	Stock Transfer	\N	2026-04-15	\N	approved	\N	normal	\N	1	1	stock	1	3	Makati Branch	Palawan Branch	\N	\N	\N	\N	\N	\N	f
15	MR-2026-5710	admin (kurtbryancruz20@gmail.com)	Stock Transfer	\N	2026-04-15	\N	approved	\N	normal	\N	1	1	stock	1	3	Makati Branch	Palawan Branch	\N	\N	\N	\N	\N	\N	f
16	MR-2026-2956	Harry Pogi (harrypogi@gmail.com)	Stock Transfer	\N	2026-04-15	\N	pending	\N	normal	\N	17	1	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
17	MR-2026-2056	admin (kurtbryancruz20@gmail.com)	Stock Transfer	\N	2026-04-15	\N	approved	\N	normal	\N	1	1	stock	1	2	Makati Branch	Bacolod Branch	\N	\N	\N	\N	\N	\N	f
18	MR-2026-3710	GM Harry	Production	\N	2026-04-16	2026-04-23	approved	\N	normal	5000.00	17	1	fund	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	f
19	MR-2026-8072	Harry Pogi	Stock Transfer	\N	2026-04-16	\N	pending	\N	normal	\N	17	1	stock	2	4	Bacolod Branch	Iloilo Branch	\N	\N	\N	\N	\N	\N	f
20	MR-2026-2919	GM Harry1	Quality Control	\N	2026-04-16	2026-04-17	approved	\N	urgent	15000.00	17	1	fund	\N	\N	\N	\N	\N	1	2026-04-16 14:47:08.056676	9	\N	\N	f
21	MR-2026-8545	Lancer (lancer@gmail.com)	Stock Transfer	\N	2026-04-18	\N	approved	\N	urgent	\N	11	2	stock	2	1	Bacolod Branch	Makati Branch	\N	11	2026-04-18 16:23:52.562574	\N	\N	\N	f
\.


--
-- TOC entry 5391 (class 0 OID 33221)
-- Dependencies: 261
-- Data for Name: module_cards; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.module_cards (id, path, label, icon, color, value, sub, trend, up) FROM stdin;
\.


--
-- TOC entry 5393 (class 0 OID 33230)
-- Dependencies: 263
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.orders (id, ref, platform, vendor, items, qty, unit, total_cost, order_date, est_delivery, status, tracking, created_by_user_id, branch_id) FROM stdin;
1	LO-2026-0001	Direct Order	BTC	Batuta	1	5	1000	2026-03-18	2026-03-23	processing	21326yehsfg	\N	\N
2	LO-2026-0001	Shopee	Bindor	diskripson	3	5	500	2026-03-10	2026-03-20	shipped	sdfef33324r	10	2
3	LO-2026-0011	Lazada	BTC	Face Mask ni fritz	5	5	9000000	2026-03-05	2026-03-26	processing	sdfef33324r877	11	2
\.


--
-- TOC entry 5395 (class 0 OID 33242)
-- Dependencies: 265
-- Data for Name: recent_activities; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.recent_activities (id, type, ref, description, status, "time") FROM stdin;
\.


--
-- TOC entry 5397 (class 0 OID 33254)
-- Dependencies: 267
-- Data for Name: revenue_data; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.revenue_data (month, revenue, expense) FROM stdin;
\.


--
-- TOC entry 5398 (class 0 OID 33260)
-- Dependencies: 268
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.roles (id, role_name, description, created_at) FROM stdin;
1	admin	Full system access	2026-03-12 10:38:03.903153
2	staff	office staff	2026-03-12 11:04:51.923931
\.


--
-- TOC entry 5400 (class 0 OID 33269)
-- Dependencies: 270
-- Data for Name: shipments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.shipments (id, ref, client, items, qty, destination, carrier, weight, scheduled_date, delivered_date, status, tracking, driver, vehicle, value, created_by_user_id, branch_id, ship_type, lalamove_link, bus_company, bus_number, shipping_number, conductor_phone, to_branch_id) FROM stdin;
1	LO-2026-0001	Fritz Gerald Dialogo	Batuta	1	Addition Hills	Dialogo	69kg	2026-03-25	\N	processing	\N	abc	e-bike	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
2	LO-2026-0001	Fritz Gerald Dialogo	sdfsd	111	adsfsdf	sdfdsf	222	2026-03-10	\N	processing	\N	sdfdsf	sdfdsf	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
3	ss	s	j	\N	\N	\N	\N	\N	\N	processing	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
4	LO-2026-0002	Gerald Dialogs	Face mask	90	Addition Hills	Dialogo Express	\N	2026-03-26	\N	processing	23Fgw5u	Frtiz	Hilux	\N	10	2	\N	\N	\N	\N	\N	\N	\N
5	LO-2026-0001	Harry	wrench1	5	\N	\N	\N	2026-04-23	\N	processing	\N	\N	\N	\N	17	1	\N	\N	\N	\N	\N	\N	\N
6	MR-2026-8545	Makati Branch	123 (x2), Computer 2 (x2), Computer (x2)	6	Makati Branch	\N	\N	\N	\N	processing	\N	\N	\N	\N	11	2	\N	\N	\N	\N	\N	\N	\N
\.


--
-- TOC entry 5402 (class 0 OID 33278)
-- Dependencies: 272
-- Data for Name: stocks; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.stocks (id, sku, name, category, qty, unit, min_qty, location, last_updated, status, branch_id, created_by_user_id, created_at, updated_at, branch_key, prepared_by_label, prepared_by_email, last_modified_by_user_id) FROM stdin;
1	SKU-001	Wrench	Tools	1	pcs	1	Bodega makati	2026-04-10	low	\N	1	2026-04-10 08:31:04.992539	2026-04-13 18:52:18.39849	makati	\N	\N	\N
2	SKU-001	Wrench	Tools	10	pcs	3	Bodega makati	2026-04-10	ok	\N	1	2026-04-10 08:32:29.92341	2026-04-13 18:52:18.39849	makati	\N	\N	\N
3	SKU-001	Wrench	Tools	10	pcs	5	Bodega makati	2026-04-13	ok	\N	1	2026-04-13 22:21:45.306164	2026-04-13 22:24:23.711609	makati	\N	\N	\N
4	SKU-001	Wrench	Tools	10	pcs	5	Bodega makati	2026-04-13	ok	\N	1	2026-04-13 22:25:56.712795	2026-04-13 22:25:56.712795	\N	\N	\N	\N
5	SKU-001	Wrench	Tools	55	pcs	5	Bodega	2026-04-13	ok	\N	1	2026-04-13 22:26:34.83988	2026-04-13 22:26:34.83988	\N	\N	\N	\N
6	SKU-001	Wrench	Tools	10	pcs	3	Bodega makati	2026-04-13	ok	\N	1	2026-04-13 22:27:20.433632	2026-04-13 22:27:20.433632	\N	\N	\N	\N
8	SKU-001	Wrench n	Tools	2	pcs	3	d	\N	low	3	1	2026-04-15 15:59:53.697619	2026-04-15 15:59:53.697619	\N	\N	\N	\N
7	SKU-001	Wrench n	Tools	2	pcs	3	d	2026-04-13	low	1	1	2026-04-13 22:43:30.220823	2026-04-15 19:32:27.123744	\N	\N	\N	\N
14	123	123	Raw Materials	9	\N	12	123	2026-04-18	low	2	1	2026-04-18 16:21:02.188527	2026-04-18 16:23:52.562574	\N	\N	\N	11
15	123	123	Raw Materials	2	\N	12	123	\N	low	1	11	2026-04-18 16:23:52.562574	2026-04-18 16:23:52.562574	\N	\N	\N	11
13	aaaa	Computer 2	Office Supplies	10	\N	\N	Iloilo	2026-04-16	ok	2	1	2026-04-17 19:10:43.296875	2026-04-18 16:23:52.562574	\N	\N	\N	11
16	aaaa	Computer 2	Office Supplies	2	\N	\N	Iloilo	\N	ok	1	11	2026-04-18 16:23:52.562574	2026-04-18 16:23:52.562574	\N	\N	\N	11
12	001	Computer	Office Supplies	3	\N	\N	Bacolod	2026-04-13	ok	2	1	2026-04-17 18:31:52.210239	2026-04-18 16:23:52.562574	\N	\N	\N	11
17	001	Computer	Office Supplies	2	\N	\N	Bacolod	\N	ok	1	11	2026-04-18 16:23:52.562574	2026-04-18 16:23:52.562574	\N	\N	\N	11
\.


--
-- TOC entry 5404 (class 0 OID 33292)
-- Dependencies: 274
-- Data for Name: transactions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transactions (id, ref, date, description, category, type, amount, status, created_by_user_id, branch_id) FROM stdin;
1	LO-2026-0001	2026-03-15	Admin	Labor	expense	1000000	completed	\N	\N
2	LO-2026-0011	2026-03-12	Payment for 10 Steel Bars	Raw Materials	income	50000	completed	11	2
3	LO-2026-0008	2026-03-19	Payment to Labor	Labor	expense	80000	completed	11	2
4	LO-2026-0008	2026-03-14	Payment for Installation of Aircon	Labor	income	120000	completed	11	2
5	LO-2026-0009	2026-04-29	Items	Utilities	expense	6000	completed	11	2
6	LO-2026-0001	2026-03-30	Admin	Labor	income	4353	completed	11	2
\.


--
-- TOC entry 5406 (class 0 OID 33306)
-- Dependencies: 276
-- Data for Name: user_branches; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.user_branches (user_id, branch_id) FROM stdin;
8	1
9	1
10	2
12	4
13	4
14	4
15	1
16	1
17	1
18	1
11	2
\.


--
-- TOC entry 5437 (class 0 OID 0)
-- Dependencies: 220
-- Name: account_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.account_requests_id_seq', 1, false);


--
-- TOC entry 5438 (class 0 OID 0)
-- Dependencies: 222
-- Name: alerts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.alerts_id_seq', 1, false);


--
-- TOC entry 5439 (class 0 OID 0)
-- Dependencies: 224
-- Name: app_users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.app_users_id_seq', 18, true);


--
-- TOC entry 5440 (class 0 OID 0)
-- Dependencies: 226
-- Name: branches_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.branches_id_seq', 4, true);


--
-- TOC entry 5441 (class 0 OID 0)
-- Dependencies: 230
-- Name: channel_discussions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.channel_discussions_id_seq', 4, true);


--
-- TOC entry 5442 (class 0 OID 0)
-- Dependencies: 232
-- Name: channel_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.channel_messages_id_seq', 11, true);


--
-- TOC entry 5443 (class 0 OID 0)
-- Dependencies: 234
-- Name: channels_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.channels_id_seq', 5, true);


--
-- TOC entry 5444 (class 0 OID 0)
-- Dependencies: 237
-- Name: chat_conversations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.chat_conversations_id_seq', 6, true);


--
-- TOC entry 5445 (class 0 OID 0)
-- Dependencies: 239
-- Name: chat_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.chat_messages_id_seq', 49, true);


--
-- TOC entry 5446 (class 0 OID 0)
-- Dependencies: 241
-- Name: deliveries_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.deliveries_id_seq', 1, false);


--
-- TOC entry 5447 (class 0 OID 0)
-- Dependencies: 243
-- Name: disbursements_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.disbursements_id_seq', 4, true);


--
-- TOC entry 5448 (class 0 OID 0)
-- Dependencies: 246
-- Name: edit_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.edit_requests_id_seq', 7, true);


--
-- TOC entry 5449 (class 0 OID 0)
-- Dependencies: 249
-- Name: incoming_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.incoming_requests_id_seq', 9, true);


--
-- TOC entry 5450 (class 0 OID 0)
-- Dependencies: 251
-- Name: invoice_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.invoice_items_id_seq', 1, true);


--
-- TOC entry 5451 (class 0 OID 0)
-- Dependencies: 253
-- Name: invoices_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.invoices_id_seq', 1, true);


--
-- TOC entry 5452 (class 0 OID 0)
-- Dependencies: 255
-- Name: logistics_status_log_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.logistics_status_log_id_seq', 1, false);


--
-- TOC entry 5453 (class 0 OID 0)
-- Dependencies: 258
-- Name: material_request_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.material_request_items_id_seq', 25, true);


--
-- TOC entry 5454 (class 0 OID 0)
-- Dependencies: 260
-- Name: material_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.material_requests_id_seq', 21, true);


--
-- TOC entry 5455 (class 0 OID 0)
-- Dependencies: 262
-- Name: module_cards_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.module_cards_id_seq', 1, false);


--
-- TOC entry 5456 (class 0 OID 0)
-- Dependencies: 264
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.orders_id_seq', 3, true);


--
-- TOC entry 5457 (class 0 OID 0)
-- Dependencies: 266
-- Name: recent_activities_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.recent_activities_id_seq', 1, false);


--
-- TOC entry 5458 (class 0 OID 0)
-- Dependencies: 269
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.roles_id_seq', 2, true);


--
-- TOC entry 5459 (class 0 OID 0)
-- Dependencies: 271
-- Name: shipments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.shipments_id_seq', 6, true);


--
-- TOC entry 5460 (class 0 OID 0)
-- Dependencies: 273
-- Name: stocks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.stocks_id_seq', 17, true);


--
-- TOC entry 5461 (class 0 OID 0)
-- Dependencies: 275
-- Name: transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transactions_id_seq', 6, true);


--
-- TOC entry 5062 (class 2606 OID 33337)
-- Name: account_requests account_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_requests
    ADD CONSTRAINT account_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 5065 (class 2606 OID 33339)
-- Name: alerts alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT alerts_pkey PRIMARY KEY (id);


--
-- TOC entry 5067 (class 2606 OID 33341)
-- Name: app_users app_users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_email_key UNIQUE (email);


--
-- TOC entry 5069 (class 2606 OID 33343)
-- Name: app_users app_users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_pkey PRIMARY KEY (id);


--
-- TOC entry 5071 (class 2606 OID 33345)
-- Name: app_users app_users_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_username_key UNIQUE (username);


--
-- TOC entry 5073 (class 2606 OID 33347)
-- Name: branches branches_branch_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_branch_code_key UNIQUE (branch_code);


--
-- TOC entry 5075 (class 2606 OID 33349)
-- Name: branches branches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_pkey PRIMARY KEY (id);


--
-- TOC entry 5077 (class 2606 OID 33351)
-- Name: budget_data budget_data_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.budget_data
    ADD CONSTRAINT budget_data_pkey PRIMARY KEY (month);


--
-- TOC entry 5079 (class 2606 OID 33353)
-- Name: cashflow_data cashflow_data_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cashflow_data
    ADD CONSTRAINT cashflow_data_pkey PRIMARY KEY (month);


--
-- TOC entry 5081 (class 2606 OID 33355)
-- Name: channel_discussions channel_discussions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_discussions
    ADD CONSTRAINT channel_discussions_pkey PRIMARY KEY (id);


--
-- TOC entry 5084 (class 2606 OID 33357)
-- Name: channel_messages channel_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_messages
    ADD CONSTRAINT channel_messages_pkey PRIMARY KEY (id);


--
-- TOC entry 5087 (class 2606 OID 33359)
-- Name: channels channels_branch_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channels
    ADD CONSTRAINT channels_branch_id_key UNIQUE (branch_id);


--
-- TOC entry 5089 (class 2606 OID 33361)
-- Name: channels channels_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channels
    ADD CONSTRAINT channels_pkey PRIMARY KEY (id);


--
-- TOC entry 5091 (class 2606 OID 33363)
-- Name: chat_conversation_participants chat_conversation_participants_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversation_participants
    ADD CONSTRAINT chat_conversation_participants_pkey PRIMARY KEY (conversation_id, user_id);


--
-- TOC entry 5094 (class 2606 OID 33365)
-- Name: chat_conversations chat_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_pkey PRIMARY KEY (id);


--
-- TOC entry 5096 (class 2606 OID 33367)
-- Name: chat_messages chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);


--
-- TOC entry 5100 (class 2606 OID 33369)
-- Name: deliveries deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_pkey PRIMARY KEY (id);


--
-- TOC entry 5102 (class 2606 OID 33371)
-- Name: disbursements disbursements_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements
    ADD CONSTRAINT disbursements_pkey PRIMARY KEY (id);


--
-- TOC entry 5104 (class 2606 OID 33373)
-- Name: discussion_read_states discussion_read_states_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discussion_read_states
    ADD CONSTRAINT discussion_read_states_pkey PRIMARY KEY (user_id, discussion_id);


--
-- TOC entry 5107 (class 2606 OID 33375)
-- Name: edit_requests edit_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.edit_requests
    ADD CONSTRAINT edit_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 5109 (class 2606 OID 33377)
-- Name: expense_categories expense_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_pkey PRIMARY KEY (category);


--
-- TOC entry 5114 (class 2606 OID 33379)
-- Name: incoming_requests incoming_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.incoming_requests
    ADD CONSTRAINT incoming_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 5116 (class 2606 OID 33381)
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- TOC entry 5118 (class 2606 OID 33383)
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- TOC entry 5120 (class 2606 OID 33385)
-- Name: logistics_status_log logistics_status_log_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.logistics_status_log
    ADD CONSTRAINT logistics_status_log_pkey PRIMARY KEY (id);


--
-- TOC entry 5122 (class 2606 OID 33387)
-- Name: logistics_summary logistics_summary_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.logistics_summary
    ADD CONSTRAINT logistics_summary_pkey PRIMARY KEY (week);


--
-- TOC entry 5124 (class 2606 OID 33389)
-- Name: material_request_items material_request_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_request_items
    ADD CONSTRAINT material_request_items_pkey PRIMARY KEY (id);


--
-- TOC entry 5126 (class 2606 OID 33391)
-- Name: material_requests material_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 5128 (class 2606 OID 33393)
-- Name: module_cards module_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.module_cards
    ADD CONSTRAINT module_cards_pkey PRIMARY KEY (id);


--
-- TOC entry 5130 (class 2606 OID 33395)
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- TOC entry 5132 (class 2606 OID 33397)
-- Name: recent_activities recent_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recent_activities
    ADD CONSTRAINT recent_activities_pkey PRIMARY KEY (id);


--
-- TOC entry 5134 (class 2606 OID 33399)
-- Name: revenue_data revenue_data_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.revenue_data
    ADD CONSTRAINT revenue_data_pkey PRIMARY KEY (month);


--
-- TOC entry 5136 (class 2606 OID 33401)
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- TOC entry 5138 (class 2606 OID 33403)
-- Name: roles roles_role_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_role_name_key UNIQUE (role_name);


--
-- TOC entry 5140 (class 2606 OID 33405)
-- Name: shipments shipments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_pkey PRIMARY KEY (id);


--
-- TOC entry 5145 (class 2606 OID 33407)
-- Name: stocks stocks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stocks
    ADD CONSTRAINT stocks_pkey PRIMARY KEY (id);


--
-- TOC entry 5147 (class 2606 OID 33409)
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- TOC entry 5149 (class 2606 OID 33411)
-- Name: user_branches user_branches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_branches
    ADD CONSTRAINT user_branches_pkey PRIMARY KEY (user_id, branch_id);


--
-- TOC entry 5082 (class 1259 OID 33412)
-- Name: idx_channel_discussions_channel; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_channel_discussions_channel ON public.channel_discussions USING btree (channel_id, status);


--
-- TOC entry 5085 (class 1259 OID 33413)
-- Name: idx_channel_messages_discussion; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_channel_messages_discussion ON public.channel_messages USING btree (discussion_id, created_at);


--
-- TOC entry 5097 (class 1259 OID 33414)
-- Name: idx_chat_messages_conversation; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_chat_messages_conversation ON public.chat_messages USING btree (conversation_id, created_at DESC);


--
-- TOC entry 5098 (class 1259 OID 33415)
-- Name: idx_chat_messages_sender; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_chat_messages_sender ON public.chat_messages USING btree (sender_id);


--
-- TOC entry 5092 (class 1259 OID 33416)
-- Name: idx_chat_participants_user; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_chat_participants_user ON public.chat_conversation_participants USING btree (user_id);


--
-- TOC entry 5105 (class 1259 OID 33417)
-- Name: idx_disc_read_states_discussion; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_disc_read_states_discussion ON public.discussion_read_states USING btree (discussion_id);


--
-- TOC entry 5110 (class 1259 OID 33418)
-- Name: idx_incoming_requests_branch; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_incoming_requests_branch ON public.incoming_requests USING btree (branch_id);


--
-- TOC entry 5111 (class 1259 OID 33419)
-- Name: idx_incoming_requests_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_incoming_requests_status ON public.incoming_requests USING btree (status);


--
-- TOC entry 5112 (class 1259 OID 33420)
-- Name: idx_incoming_requests_submitted; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_incoming_requests_submitted ON public.incoming_requests USING btree (submitted_by_user_id);


--
-- TOC entry 5141 (class 1259 OID 33421)
-- Name: idx_stocks_branch; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_stocks_branch ON public.stocks USING btree (branch_id);


--
-- TOC entry 5142 (class 1259 OID 33422)
-- Name: idx_stocks_branch_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_stocks_branch_key ON public.stocks USING btree (branch_key);


--
-- TOC entry 5143 (class 1259 OID 33423)
-- Name: idx_stocks_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_stocks_status ON public.stocks USING btree (status);


--
-- TOC entry 5063 (class 1259 OID 33424)
-- Name: uq_pending_request_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX uq_pending_request_email ON public.account_requests USING btree (email) WHERE ((status)::text = 'pending'::text);


--
-- TOC entry 5201 (class 2620 OID 33425)
-- Name: stocks trg_stock_status; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_stock_status BEFORE INSERT OR UPDATE ON public.stocks FOR EACH ROW EXECUTE FUNCTION public.update_stock_status();


--
-- TOC entry 5155 (class 2606 OID 33426)
-- Name: channel_discussions channel_discussions_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_discussions
    ADD CONSTRAINT channel_discussions_approved_by_user_id_fkey FOREIGN KEY (approved_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5156 (class 2606 OID 33431)
-- Name: channel_discussions channel_discussions_channel_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_discussions
    ADD CONSTRAINT channel_discussions_channel_id_fkey FOREIGN KEY (channel_id) REFERENCES public.channels(id) ON DELETE CASCADE;


--
-- TOC entry 5157 (class 2606 OID 33436)
-- Name: channel_discussions channel_discussions_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_discussions
    ADD CONSTRAINT channel_discussions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5158 (class 2606 OID 33441)
-- Name: channel_messages channel_messages_discussion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_messages
    ADD CONSTRAINT channel_messages_discussion_id_fkey FOREIGN KEY (discussion_id) REFERENCES public.channel_discussions(id) ON DELETE CASCADE;


--
-- TOC entry 5159 (class 2606 OID 33446)
-- Name: channel_messages channel_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channel_messages
    ADD CONSTRAINT channel_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.app_users(id);


--
-- TOC entry 5160 (class 2606 OID 33451)
-- Name: channels channels_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.channels
    ADD CONSTRAINT channels_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- TOC entry 5161 (class 2606 OID 33456)
-- Name: chat_conversation_participants chat_conversation_participants_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversation_participants
    ADD CONSTRAINT chat_conversation_participants_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;


--
-- TOC entry 5162 (class 2606 OID 33461)
-- Name: chat_conversation_participants chat_conversation_participants_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_conversation_participants
    ADD CONSTRAINT chat_conversation_participants_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- TOC entry 5163 (class 2606 OID 33466)
-- Name: chat_messages chat_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;


--
-- TOC entry 5164 (class 2606 OID 33471)
-- Name: chat_messages chat_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.app_users(id);


--
-- TOC entry 5165 (class 2606 OID 33476)
-- Name: deliveries deliveries_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5166 (class 2606 OID 33481)
-- Name: deliveries deliveries_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5167 (class 2606 OID 33486)
-- Name: disbursements disbursements_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements
    ADD CONSTRAINT disbursements_approved_by_user_id_fkey FOREIGN KEY (approved_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5168 (class 2606 OID 33491)
-- Name: disbursements disbursements_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements
    ADD CONSTRAINT disbursements_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5169 (class 2606 OID 33496)
-- Name: disbursements disbursements_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements
    ADD CONSTRAINT disbursements_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5170 (class 2606 OID 33501)
-- Name: disbursements disbursements_incoming_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.disbursements
    ADD CONSTRAINT disbursements_incoming_request_id_fkey FOREIGN KEY (incoming_request_id) REFERENCES public.incoming_requests(id);


--
-- TOC entry 5171 (class 2606 OID 33506)
-- Name: discussion_read_states discussion_read_states_discussion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discussion_read_states
    ADD CONSTRAINT discussion_read_states_discussion_id_fkey FOREIGN KEY (discussion_id) REFERENCES public.channel_discussions(id) ON DELETE CASCADE;


--
-- TOC entry 5172 (class 2606 OID 33511)
-- Name: discussion_read_states discussion_read_states_last_read_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discussion_read_states
    ADD CONSTRAINT discussion_read_states_last_read_message_id_fkey FOREIGN KEY (last_read_message_id) REFERENCES public.channel_messages(id) ON DELETE SET NULL;


--
-- TOC entry 5173 (class 2606 OID 33516)
-- Name: discussion_read_states discussion_read_states_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.discussion_read_states
    ADD CONSTRAINT discussion_read_states_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- TOC entry 5174 (class 2606 OID 33521)
-- Name: edit_requests edit_requests_requested_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.edit_requests
    ADD CONSTRAINT edit_requests_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.app_users(id);


--
-- TOC entry 5175 (class 2606 OID 33526)
-- Name: edit_requests edit_requests_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.edit_requests
    ADD CONSTRAINT edit_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.app_users(id);


--
-- TOC entry 5153 (class 2606 OID 33531)
-- Name: app_users fk_created_by; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT fk_created_by FOREIGN KEY (created_by) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- TOC entry 5150 (class 2606 OID 33536)
-- Name: account_requests fk_requested_branch; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_requests
    ADD CONSTRAINT fk_requested_branch FOREIGN KEY (requested_branch_id) REFERENCES public.branches(id) ON DELETE RESTRICT;


--
-- TOC entry 5151 (class 2606 OID 33541)
-- Name: account_requests fk_requested_role; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_requests
    ADD CONSTRAINT fk_requested_role FOREIGN KEY (requested_role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- TOC entry 5152 (class 2606 OID 33546)
-- Name: account_requests fk_reviewed_by; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_requests
    ADD CONSTRAINT fk_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- TOC entry 5154 (class 2606 OID 33551)
-- Name: app_users fk_role; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT fk_role FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- TOC entry 5176 (class 2606 OID 33556)
-- Name: incoming_requests incoming_requests_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.incoming_requests
    ADD CONSTRAINT incoming_requests_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5177 (class 2606 OID 33561)
-- Name: incoming_requests incoming_requests_reviewed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.incoming_requests
    ADD CONSTRAINT incoming_requests_reviewed_by_user_id_fkey FOREIGN KEY (reviewed_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5178 (class 2606 OID 33566)
-- Name: incoming_requests incoming_requests_submitted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.incoming_requests
    ADD CONSTRAINT incoming_requests_submitted_by_user_id_fkey FOREIGN KEY (submitted_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5179 (class 2606 OID 33571)
-- Name: invoice_items invoice_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- TOC entry 5180 (class 2606 OID 33576)
-- Name: invoices invoices_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5181 (class 2606 OID 33581)
-- Name: invoices invoices_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5182 (class 2606 OID 33586)
-- Name: logistics_status_log logistics_status_log_processed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.logistics_status_log
    ADD CONSTRAINT logistics_status_log_processed_by_fkey FOREIGN KEY (processed_by) REFERENCES public.app_users(id);


--
-- TOC entry 5183 (class 2606 OID 33591)
-- Name: material_request_items material_request_items_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_request_items
    ADD CONSTRAINT material_request_items_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.material_requests(id) ON DELETE CASCADE;


--
-- TOC entry 5184 (class 2606 OID 33596)
-- Name: material_requests material_requests_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_approved_by_user_id_fkey FOREIGN KEY (approved_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5185 (class 2606 OID 33601)
-- Name: material_requests material_requests_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5186 (class 2606 OID 33606)
-- Name: material_requests material_requests_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5187 (class 2606 OID 33611)
-- Name: material_requests material_requests_from_branch_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_from_branch_fkey FOREIGN KEY (from_branch) REFERENCES public.branches(id);


--
-- TOC entry 5188 (class 2606 OID 33616)
-- Name: material_requests material_requests_incoming_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_incoming_request_id_fkey FOREIGN KEY (incoming_request_id) REFERENCES public.incoming_requests(id);


--
-- TOC entry 5189 (class 2606 OID 33621)
-- Name: material_requests material_requests_to_branch_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_requests
    ADD CONSTRAINT material_requests_to_branch_fkey FOREIGN KEY (to_branch) REFERENCES public.branches(id);


--
-- TOC entry 5190 (class 2606 OID 33626)
-- Name: orders orders_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5191 (class 2606 OID 33631)
-- Name: orders orders_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5192 (class 2606 OID 33636)
-- Name: shipments shipments_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5193 (class 2606 OID 33641)
-- Name: shipments shipments_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5194 (class 2606 OID 33646)
-- Name: stocks stocks_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stocks
    ADD CONSTRAINT stocks_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- TOC entry 5195 (class 2606 OID 33651)
-- Name: stocks stocks_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stocks
    ADD CONSTRAINT stocks_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- TOC entry 5196 (class 2606 OID 33677)
-- Name: stocks stocks_last_modified_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stocks
    ADD CONSTRAINT stocks_last_modified_by_user_id_fkey FOREIGN KEY (last_modified_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5197 (class 2606 OID 33656)
-- Name: transactions transactions_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- TOC entry 5198 (class 2606 OID 33661)
-- Name: transactions transactions_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id);


--
-- TOC entry 5199 (class 2606 OID 33666)
-- Name: user_branches user_branches_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_branches
    ADD CONSTRAINT user_branches_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- TOC entry 5200 (class 2606 OID 33671)
-- Name: user_branches user_branches_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_branches
    ADD CONSTRAINT user_branches_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


-- Completed on 2026-04-19 13:28:42

--
-- PostgreSQL database dump complete
--

\unrestrict EmiffLie6TiJSiQCkWwYxlzjnH4sEcsWl2Vt3e6PN09KTYOct43yCPr9JyGOAbV

