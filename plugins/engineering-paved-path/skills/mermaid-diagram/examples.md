# Mermaid Diagram Examples

Templates for each diagram type, using an online shop as the example. Replace the names with those from your project.

---

## 1. Flowchart — Checkout

```mermaid
flowchart TD
    A((Customer)) --> B[Submit order]
    B --> C{Items in stock?}
    C -->|No| D[Show unavailable items]
    D --> B
    C -->|Yes| E[Charge payment]
    E --> F{Payment accepted?}
    F -->|No| G[Show payment error]
    G --> B
    F -->|Yes| H[Create order]
    H --> I[Send confirmation]
```

---

## 2. Sequence Diagram — Login

```mermaid
sequenceDiagram
    actor User
    participant Web as Web app
    participant API
    participant DB as Database

    User->>Web: Enter credentials
    Web->>API: POST /sessions
    activate API
    API->>DB: Find user by email
    DB-->>API: User record
    API->>API: Verify password hash
    alt Valid credentials
        API-->>Web: 201 with HttpOnly session cookie
        Web-->>User: Show account page
    else Invalid credentials
        API-->>Web: 401 Unauthorized
        Web-->>User: Show error
    end
    deactivate API
```

---

## 3. Sequence Diagram — Request Pipeline

```mermaid
sequenceDiagram
    participant Client
    participant Limit as Rate limiter
    participant Auth
    participant Handler
    participant DB as Database

    Client->>Limit: POST /orders
    alt Limit exceeded
        Limit-->>Client: 429 Too Many Requests
    else Within limit
        Limit->>Auth: Forward request
        alt Not signed in
            Auth-->>Client: 401 Unauthorized
        else Signed in
            Auth->>Handler: Forward with user
            Handler->>DB: Insert order
            DB-->>Handler: Order record
            Handler-->>Client: 201 Created
        end
    end
```

---

## 4. ER Diagram — Shop Schema

```mermaid
erDiagram
    CUSTOMER {
        bigint id PK
        text email UK
        text name
        timestamptz created_at
    }

    ORDER {
        bigint id PK
        bigint customer_id FK
        text status "pending, paid, shipped, cancelled"
        timestamptz created_at
    }

    ORDER_ITEM {
        bigint order_id PK, FK
        bigint product_id PK, FK
        integer quantity
        numeric unit_price
    }

    PRODUCT {
        bigint id PK
        text name
        numeric price
    }

    CUSTOMER ||--o{ ORDER : "places"
    ORDER ||--|{ ORDER_ITEM : "contains"
    PRODUCT ||--o{ ORDER_ITEM : "appears in"
```

---

## 5. State Diagram — Order Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: Order placed
    Pending --> Paid: Payment accepted
    Pending --> Cancelled: Payment failed
    Paid --> Fulfillment: Warehouse accepts
    Paid --> Cancelled: Customer cancels
    Fulfillment --> Delivered: Carrier confirms
    Delivered --> [*]
    Cancelled --> [*]

    state Fulfillment {
        [*] --> Packing
        Packing --> Shipped: Label printed
    }
```

---

## 6. Flowchart — File Upload Checks

```mermaid
flowchart LR
    A[Receive file] --> B{Type allowed?}
    B -->|No| C[Reject: 415]
    B -->|Yes| D{Within size limit?}
    D -->|No| E[Reject: 413]
    D -->|Yes| F[Generate file name]
    F --> G[Store file]
    G --> H[Save path in database]

    style C fill:#ff6b6b,color:#fff
    style E fill:#ff6b6b,color:#fff
    style H fill:#51cf66,color:#fff
```

---

## 7. Flowchart — Components with Subgraphs

```mermaid
flowchart LR
    subgraph Client
        Web[Web app]
        Mobile[Mobile app]
    end
    subgraph Backend
        API[API]
        Worker[Worker]
        Queue[[Queue]]
    end
    DB[(Database)]

    Web -->|HTTPS| API
    Mobile -->|HTTPS| API
    API -->|publishes jobs| Queue
    Queue -->|delivers jobs| Worker
    API -->|reads and writes| DB
    Worker -->|updates| DB
```

---

## 8. Class Diagram — Domain Model

```mermaid
classDiagram
    class Order {
        +String id
        +OrderStatus status
        -OrderItem[] items
        +addItem(product, quantity) void
        +total() Money
        +cancel() void
    }

    class OrderItem {
        +Int quantity
        +Money unitPrice
        +subtotal() Money
    }

    class PaymentProvider {
        <<interface>>
        +charge(amount) PaymentResult
    }

    class CardPaymentProvider {
        +charge(amount) PaymentResult
    }

    Order "1" *-- "1..*" OrderItem : contains
    PaymentProvider <|.. CardPaymentProvider
    Order ..> PaymentProvider : paid through
```

---

## 9. Gantt Chart — Feature Plan

```mermaid
gantt
    dateFormat YYYY-MM-DD
    title Saved Carts

    section Backend
        Database schema   :done, db, 2026-01-05, 2d
        API endpoints     :active, api, after db, 3d

    section Frontend
        Cart page         :cart, after api, 3d

    section Release
        End-to-end tests  :e2e, after cart, 2d
        Rollout           :milestone, after e2e, 0d
```

---

## 10. Mindmap — Product Areas

```mermaid
mindmap
  root((Online shop))
    Catalog
      Search
      Categories
    Checkout
      Cart
      Payment
    Account
      Orders
      Addresses
```

---

## 11. Pie Chart — Orders by Channel

```mermaid
pie title Orders by Channel
    "Web" : 58
    "Mobile app" : 34
    "Phone" : 8
```
