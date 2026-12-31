/**
 * Technical test fixtures for verifying Mermaid rendering, validation, editing, and export.
 *
 * IMPORTANT:
 * - These are static developer test fixtures, NOT AI-generated outputs.
 * - Never auto-insert these as project analysis results for actual users.
 */
export const ARCHITECTURE_TEST_FIXTURES = Object.freeze([
  {
    id: 'fixture-ecommerce-system',
    label: 'Test Fixture: E-commerce System',
    diagramType: 'system',
    projectName: 'E-commerce Platform (Fixture)',
    source: `flowchart LR
  Customer["Customer Browser"] --> Frontend["React Frontend"]
  Frontend --> API["Backend API"]
  API --> Auth["Authentication Service"]
  API --> Products["Product Service"]
  API --> Orders["Order Service"]
  Orders --> Payments["Payment Gateway"]
  Auth --> DB[("Primary Database")]
  Products --> DB
  Orders --> DB`,
  },
  {
    id: 'fixture-hospital-component',
    label: 'Test Fixture: Hospital Management',
    diagramType: 'component',
    projectName: 'Hospital Management System (Fixture)',
    source: `flowchart TD
  subgraph Portals["Client Portals"]
    PatientPortal["Patient Portal"]
    DoctorPortal["Doctor Portal"]
  end

  subgraph Backend["Application Backend"]
    Gateway["API Router & Auth Guard"]
    Appointments["Appointment Management"]
    Records["Patient Records Module"]
    Notifications["Notification Dispatcher"]
  end

  DB[("Clinical Database")]

  PatientPortal --> Gateway
  DoctorPortal --> Gateway
  Gateway --> Appointments
  Gateway --> Records
  Appointments --> Notifications
  Appointments --> DB
  Records --> DB`,
  },
  {
    id: 'fixture-food-delivery-dataflow',
    label: 'Test Fixture: Food Delivery Data Flow',
    diagramType: 'dataflow',
    projectName: 'Food Delivery Application (Fixture)',
    source: `flowchart LR
  Customer["Customer App"] -->|"1. Place order"| OrderProc["Order Processing"]
  OrderProc -->|"2. Charge order"| Payment["Payment Integration"]
  Payment -->|"3. Confirmation"| OrderProc
  OrderProc -->|"4. Notify order"| Restaurant["Restaurant Management"]
  Restaurant -->|"5. Ready status"| OrderProc
  OrderProc -->|"6. Assign courier"| Delivery["Delivery Management"]
  Delivery -->|"7. Live tracking"| Customer
  OrderProc -->|"Persist state"| Store[("Orders Store")]`,
  },
  {
    id: 'fixture-database-er',
    label: 'Test Fixture: Database ER Diagram',
    diagramType: 'er',
    projectName: 'Order Domain Schema (Fixture)',
    source: `erDiagram
  USER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : referenced_by
  ORDER ||--o| PAYMENT : settled_by

  USER {
    uuid id PK
    string email
    string full_name
    datetime created_at
  }

  PRODUCT {
    uuid id PK
    string sku
    string name
    integer price_cents
  }

  ORDER {
    uuid id PK
    uuid user_id FK
    string status
    integer total_cents
    datetime created_at
  }

  ORDER_ITEM {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    integer quantity
    integer unit_price_cents
  }

  PAYMENT {
    uuid id PK
    uuid order_id FK
    string provider_ref
    string status
    datetime paid_at
  }`,
  },
  {
    id: 'fixture-deployment',
    label: 'Test Fixture: Deployment Architecture',
    diagramType: 'deployment',
    projectName: 'Cloud Deployment (Fixture)',
    source: `flowchart TB
  User["End User"] --> CDN["Edge CDN & Static Hosting"]

  subgraph Edge["Application Runtime"]
    Pages["Frontend SPA (Cloudflare Pages)"]
    Worker["API Runtime (Cloudflare Workers)"]
  end

  subgraph Infra["Data & External Services"]
    DB[("Managed PostgreSQL")]
    Cache[("Edge Cache / KV")]
    Auth["Identity Provider"]
    Email["Transactional Email API"]
  end

  CDN --> Pages
  Pages -->|"HTTPS JSON"| Worker
  Worker --> DB
  Worker --> Cache
  Worker --> Auth
  Worker --> Email`,
  },
]);
