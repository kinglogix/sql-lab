# Exercise bank for the Intermediate SQL module.
# Each exercise: id, prompt, hint, check, queries [(label, tsql, duck_override)], note
EX = []
def ex(lesson, id, prompt, queries, hint='', check='', note=''):
    EX.append(dict(lesson=lesson, id=id, prompt=prompt, hint=hint, check=check, note=note,
                   queries=[q if isinstance(q, dict) else {'label': '', 'tsql': q} for q in queries]))

def q(tsql, label='', duck=None):
    d = {'label': label, 'tsql': tsql.strip()}
    if duck: d['duck'] = duck.strip()
    return d

# ---------- Lesson 1 ----------
L = 'L1'
ex(L, '1.1', 'How many orders are there in total?', [q("""
SELECT COUNT(*) AS order_count
FROM dbo.Orders;""")], check='dbo.Orders has 830 rows.')
ex(L, '1.2', 'In one query, return the total, average, minimum and maximum freight across all orders.', [q("""
SELECT
    SUM(Freight) AS total_freight,
    AVG(Freight) AS avg_freight,
    MIN(Freight) AS min_freight,
    MAX(Freight) AS max_freight
FROM dbo.Orders;""")], hint='List several aggregate functions in one SELECT, separated by commas.')
ex(L, '1.3', 'How many different customers have placed orders? How many different countries were orders shipped to?', [q("""
SELECT
    COUNT(DISTINCT CustomerID)  AS customers_with_orders,
    COUNT(DISTINCT ShipCountry) AS ship_countries
FROM dbo.Orders;""")], hint='COUNT(DISTINCT column) counts unique values.',
   note='89 of the 91 customers have ordered. Two customers exist with no orders, which you can confirm once you learn anti-joins.')
ex(L, '1.4', 'From dbo.Orders, return COUNT(*), COUNT(ShippedDate) and COUNT(ShipRegion) side by side. Why are the three numbers different?', [q("""
SELECT
    COUNT(*)           AS all_orders,
    COUNT(ShippedDate) AS shipped_orders,
    COUNT(ShipRegion)  AS orders_with_region
FROM dbo.Orders;""")], note='COUNT(*) counts rows; COUNT(column) skips NULLs. The gaps are 21 unshipped orders and 507 orders with no region.')
ex(L, '1.5', 'From dbo.[Order Details], return the total units sold and the number of order lines.', [q("""
SELECT
    SUM(Quantity) AS total_units,
    COUNT(*)      AS order_lines
FROM dbo.[Order Details];""")], note='2,155 lines across 830 orders: this table is one row per order line, not per order.')

# ---------- Lesson 2 ----------
L = 'L2'
ex(L, '2.1', 'List every distinct country orders were shipped to, alphabetically.', [q("""
SELECT DISTINCT ShipCountry
FROM dbo.Orders
ORDER BY ShipCountry;""")])
ex(L, '2.2', 'For each ship country, show the number of orders and total freight. Sort by total freight, highest first.', [q("""
SELECT
    ShipCountry,
    COUNT(*)     AS order_count,
    SUM(Freight) AS total_freight
FROM dbo.Orders
GROUP BY ShipCountry
ORDER BY total_freight DESC;""")], check='The order counts add up to 830.')
ex(L, '2.3', 'For each employee (EmployeeID), show the number of orders they took. Who took the most?', [q("""
SELECT
    EmployeeID,
    COUNT(*) AS order_count
FROM dbo.Orders
GROUP BY EmployeeID
ORDER BY order_count DESC;""")], check='The order counts add up to 830.')
ex(L, '2.4', 'For each CategoryID in dbo.Products, show the number of products and the average unit price. Then run SELECT * FROM dbo.Categories; to see what each ID means.', [q("""
SELECT
    CategoryID,
    COUNT(*)       AS product_count,
    AVG(UnitPrice) AS avg_unit_price
FROM dbo.Products
GROUP BY CategoryID
ORDER BY CategoryID;"""), q("""
SELECT CategoryID, CategoryName
FROM dbo.Categories;""", label='Category lookup')])
ex(L, '2.5', 'For each shipper (ShipVia), show the number of orders and average freight.', [q("""
SELECT
    ShipVia,
    COUNT(*)     AS order_count,
    AVG(Freight) AS avg_freight
FROM dbo.Orders
GROUP BY ShipVia
ORDER BY ShipVia;""")], check='The order counts add up to 830.')

# ---------- Lesson 3 ----------
L = 'L3'
ex(L, '3.1', 'For each combination of ship country and shipper, show the order count and total freight. Sort by country A–Z, then total freight highest first.', [q("""
SELECT
    ShipCountry,
    ShipVia,
    COUNT(*)     AS order_count,
    SUM(Freight) AS total_freight
FROM dbo.Orders
GROUP BY ShipCountry, ShipVia
ORDER BY ShipCountry ASC, total_freight DESC;""")])
ex(L, '3.2', 'For each order year and employee, show the number of orders.', [q("""
SELECT
    YEAR(OrderDate) AS order_year,
    EmployeeID,
    COUNT(*)        AS order_count
FROM dbo.Orders
GROUP BY YEAR(OrderDate), EmployeeID
ORDER BY order_year, EmployeeID;""")], hint='YEAR(OrderDate) must appear in both SELECT and GROUP BY.',
   note='The alias order_year can\'t be used in GROUP BY, which runs before SELECT, so the expression is repeated.')
ex(L, '3.3', 'For each ship city, show the average freight and the order count. Sort by average freight, highest first. Are the top averages based on many orders or just one or two?', [q("""
SELECT
    ShipCity,
    COUNT(*)     AS order_count,
    AVG(Freight) AS avg_freight
FROM dbo.Orders
GROUP BY ShipCity
ORDER BY avg_freight DESC;""")], note='Several top averages rest on a handful of orders. That\'s why the count belongs next to every average.')
ex(L, '3.4', 'Look at your 3.1 results for Germany and Ireland. Does every country use all three shippers? For any missing combination, which reason (data loss, no instances, impossible combination) is most likely?', [q("""
SELECT
    ShipCountry,
    COUNT(DISTINCT ShipVia) AS shippers_used
FROM dbo.Orders
GROUP BY ShipCountry
HAVING COUNT(DISTINCT ShipVia) < 3
ORDER BY ShipCountry;""", label='Countries missing at least one shipper')],
   note='Trick question: the check returns no rows, so every country used all three shippers. If a pair were missing, the likeliest reason would be "no instances occurred". The check uses HAVING from lesson 10; an empty result can be a correct answer.')

# ---------- Lesson 4 ----------
L = 'L4'
ex(L, '4.1', 'From dbo.[Order Details], show each line\'s OrderID, ProductID and gross amount (UnitPrice × Quantity).', [q("""
SELECT
    OrderID,
    ProductID,
    UnitPrice * Quantity AS gross_amount
FROM dbo.[Order Details];""")], check='Still 2,155 rows.')
ex(L, '4.2', 'Add two more columns: the discount amount and the net amount after discount.', [q("""
SELECT
    OrderID,
    ProductID,
    UnitPrice * Quantity                  AS gross_amount,
    UnitPrice * Quantity * Discount       AS discount_amount,
    UnitPrice * Quantity * (1 - Discount) AS net_amount
FROM dbo.[Order Details];""")], check='gross − discount = net on any row you pick.',
   note='Discount is a real (floating-point) type, so SQL Server shows long decimals. Wrap in CAST(... AS DECIMAL(12,2)) for clean currency.')
ex(L, '4.3', 'From dbo.Products, show each product\'s inventory value (UnitPrice × UnitsInStock).', [q("""
SELECT
    ProductID,
    ProductName,
    UnitPrice * UnitsInStock AS inventory_value
FROM dbo.Products;""")])
ex(L, '4.4', 'From dbo.Products, calculate the ratio of UnitsOnOrder to UnitsInStock.', [q("""
SELECT
    ProductID,
    ProductName,
    UnitsOnOrder,
    UnitsInStock,
    UnitsOnOrder * 1.0 / NULLIF(UnitsInStock, 0) AS on_order_to_stock
FROM dbo.Products;""")], hint='Some products have 0 in stock (divide by zero), and both columns are whole numbers (decimals dropped).',
   note='* 1.0 keeps decimals; NULLIF returns NULL instead of an error for out-of-stock products.')
ex(L, '4.5', 'From dbo.Orders, calculate the days between OrderDate and ShippedDate for each order. What happens for unshipped orders?', [q("""
SELECT
    OrderID,
    OrderDate,
    ShippedDate,
    DATEDIFF(day, OrderDate, ShippedDate) AS days_to_ship
FROM dbo.Orders;""")], hint='DATEDIFF(day, start_date, end_date).', note='Unshipped orders return NULL: any calculation involving NULL is NULL.')

# ---------- Lesson 5 ----------
L = 'L5'
ex(L, '5.1', 'Using a CTE: in step 1, calculate each order line\'s gross and net amounts. In step 2, calculate the savings (gross − net) and savings as a percentage of gross, rounded to 2 decimals.', [q("""
WITH line_amounts AS (
    SELECT
        OrderID,
        ProductID,
        UnitPrice * Quantity                  AS gross_amount,
        UnitPrice * Quantity * (1 - Discount) AS net_amount
    FROM dbo.[Order Details]
)
SELECT
    *,
    gross_amount - net_amount AS savings,
    ROUND(100.0 * (gross_amount - net_amount) / NULLIF(gross_amount, 0), 2) AS savings_pct
FROM line_amounts;""")])
ex(L, '5.2', 'Using a scalar subquery, show each order\'s freight and how far it is above or below the average freight across all orders.', [q("""
SELECT
    OrderID,
    Freight,
    Freight - (SELECT AVG(Freight) FROM dbo.Orders) AS freight_vs_avg
FROM dbo.Orders;""")])
ex(L, '5.3', 'Show each product\'s share of total inventory value, as a percentage rounded to 2 decimals.', [q("""
SELECT
    ProductID,
    ProductName,
    UnitPrice * UnitsInStock AS inventory_value,
    ROUND(100.0 * UnitPrice * UnitsInStock
          / NULLIF((SELECT SUM(UnitPrice * UnitsInStock) FROM dbo.Products), 0), 2) AS pct_of_inventory
FROM dbo.Products
ORDER BY pct_of_inventory DESC;""")])
ex(L, '5.4', 'For each ship country, show total freight and that country\'s share of all freight, as a percentage.', [q("""
SELECT
    ShipCountry,
    SUM(Freight) AS total_freight,
    ROUND(100.0 * SUM(Freight) / (SELECT SUM(Freight) FROM dbo.Orders), 2) AS pct_of_freight
FROM dbo.Orders
GROUP BY ShipCountry
ORDER BY total_freight DESC;""")], note='SUM(SUM(Freight)) OVER () is an equivalent denominator, using a window function instead of a subquery.')
ex(L, '5.5', 'Verify 5.3: write a query that adds up all the product shares.', [q("""
WITH shares AS (
    SELECT 100.0 * UnitPrice * UnitsInStock
           / NULLIF((SELECT SUM(UnitPrice * UnitsInStock) FROM dbo.Products), 0) AS pct_of_inventory
    FROM dbo.Products
)
SELECT SUM(pct_of_inventory) AS total_pct
FROM shares;""")], check='It should equal 100, or within a rounding hair of it.',
   note='In SQL Server you may see 99.99-something, because the money type keeps 4 decimals at each step.')

# ---------- Lesson 6 ----------
L = 'L6'
ex(L, '6.1', 'List all orders shipped to Germany.', [q("""
SELECT OrderID, CustomerID, OrderDate, ShipCity, Freight
FROM dbo.Orders
WHERE ShipCountry = 'Germany';""")])
ex(L, '6.2', 'List products with a unit price over $50, most expensive first.', [q("""
SELECT ProductName, UnitPrice
FROM dbo.Products
WHERE UnitPrice > 50
ORDER BY UnitPrice DESC;""")])
ex(L, '6.3', 'Find customers whose company name contains "Market". Then find customers whose name starts with "A".', [q("""
SELECT CustomerID, CompanyName
FROM dbo.Customers
WHERE CompanyName LIKE '%Market%';""", label='Contains "Market"'), q("""
SELECT CustomerID, CompanyName
FROM dbo.Customers
WHERE CompanyName LIKE 'A%';""", label='Starts with "A"')])
ex(L, '6.4', 'List orders that haven\'t shipped yet.', [q("""
SELECT OrderID, OrderDate, RequiredDate
FROM dbo.Orders
WHERE ShippedDate IS NULL;""")], hint='What does a missing ShippedDate look like?')
ex(L, '6.5', 'How many customers have a Region, and how many don\'t?', [q("""
SELECT
    COUNT(Region)            AS with_region,
    COUNT(*) - COUNT(Region) AS without_region
FROM dbo.Customers;""")], check='The two counts add up to 91.', note='= NULL never matches anything; use IS NULL / IS NOT NULL.')

# ---------- Lesson 7 ----------
L = 'L7'
ex(L, '7.1', 'List orders shipped to the USA with freight over $100.', [q("""
SELECT OrderID, ShipCountry, Freight
FROM dbo.Orders
WHERE ShipCountry = 'USA'
  AND Freight > 100;""")])
ex(L, '7.2', 'List orders shipped to France or Germany using OR. Then rewrite it using IN.', [q("""
SELECT COUNT(*) AS order_count
FROM dbo.Orders
WHERE ShipCountry = 'France' OR ShipCountry = 'Germany';""", label='Using OR (counted)'), q("""
SELECT COUNT(*) AS order_count
FROM dbo.Orders
WHERE ShipCountry IN ('France', 'Germany');""", label='Using IN (counted)')], check='Both versions return the same count.')
ex(L, '7.3', 'The precedence trap. Count the rows for each version, then explain the difference.', [q("""
SELECT COUNT(*) AS order_count
FROM dbo.Orders
WHERE ShipCountry = 'USA' OR ShipCountry = 'Canada' AND Freight > 100;""", label='Without parentheses'), q("""
SELECT COUNT(*) AS order_count
FROM dbo.Orders
WHERE (ShipCountry = 'USA' OR ShipCountry = 'Canada') AND Freight > 100;""", label='With parentheses')],
   note='AND runs before OR. Without parentheses the filter means "every USA order, plus Canada orders over $100".')
ex(L, '7.4', 'List products in categories 1 or 2 that are still active (not discontinued) and have fewer than 20 units in stock.', [q("""
SELECT ProductName, CategoryID, UnitsInStock
FROM dbo.Products
WHERE CategoryID IN (1, 2)
  AND Discontinued = 0
  AND UnitsInStock < 20;""")])
ex(L, '7.5', 'List all orders placed in 1997, using a date range rather than YEAR().', [q("""
SELECT OrderID, OrderDate
FROM dbo.Orders
WHERE OrderDate >= '1997-01-01'
  AND OrderDate <  '1998-01-01';""")])

# ---------- Lesson 8 ----------
L = 'L8'
ex(L, '8.1', 'Show the 10 orders with the highest freight. Then try TOP 10 WITH TIES.', [q("""
SELECT TOP 10 OrderID, ShipCountry, Freight
FROM dbo.Orders
ORDER BY Freight DESC;""")], note='WITH TIES adds any extra rows tied with the 10th. In this data the 10th value has no tie, so both versions return 10 rows.')
ex(L, '8.2', 'Show the 5 cheapest products.', [q("""
SELECT TOP 5 ProductName, UnitPrice
FROM dbo.Products
ORDER BY UnitPrice ASC;""")])
ex(L, '8.3', 'Using a CTE, build three 1/0 condition columns on orders: is_late (shipped after the required date), is_heavy (freight over $100) and is_usa. Then keep orders that are late and either heavy or to the USA.', [q("""
WITH order_flags AS (
    SELECT
        OrderID,
        ShipCountry,
        Freight,
        RequiredDate,
        ShippedDate,
        CASE WHEN ShippedDate > RequiredDate THEN 1 ELSE 0 END AS is_late,
        CASE WHEN Freight > 100            THEN 1 ELSE 0 END AS is_heavy,
        CASE WHEN ShipCountry = 'USA'      THEN 1 ELSE 0 END AS is_usa
    FROM dbo.Orders
)
SELECT *
FROM order_flags
WHERE is_late = 1
  AND (is_heavy = 1 OR is_usa = 1);""")], check='Run step 1 alone first and spot-check a few rows by hand.',
   note='Unshipped orders get is_late = 0, because comparing NULL to a date is never true.')
ex(L, '8.4', 'Using NOT, list orders that are not (shipped to the USA or freight over $100).', [q("""
SELECT COUNT(*) AS not_usa_and_not_heavy
FROM dbo.Orders
WHERE NOT (ShipCountry = 'USA' OR Freight > 100);""", label='With NOT (counted)'), q("""
SELECT COUNT(*) AS usa_or_heavy
FROM dbo.Orders
WHERE ShipCountry = 'USA' OR Freight > 100;""", label='Without NOT (counted)')], check='The two counts add up to 830.',
   note='They add to 830 only because neither column has NULLs. NOT of unknown is still unknown, and WHERE keeps only rows that are true. A true part of an OR can still decide it.')
ex(L, '8.5', 'Pick three rows from your 8.3 result and verify each against the conditions by hand. Then pick one excluded order and confirm why.', [],
   note='No single answer: this is a verification habit. Compare ShippedDate with RequiredDate, then Freight and ShipCountry.')

# ---------- Lesson 9 ----------
L = 'L9'
ex(L, '9.1', 'Add a freight band to each order: "High" for $100 or more, "Medium" for $25 or more, otherwise "Low".', [q("""
SELECT
    OrderID,
    Freight,
    CASE
        WHEN Freight >= 100 THEN 'High'
        WHEN Freight >= 25  THEN 'Medium'
        ELSE 'Low'
    END AS freight_band
FROM dbo.Orders;""")])
ex(L, '9.2', 'Rewrite 9.1 with the conditions in the wrong order (the $25 check first). Do any orders still show "High"? Why not?', [q("""
WITH banded AS (
    SELECT
        CASE
            WHEN Freight >= 25  THEN 'Medium'
            WHEN Freight >= 100 THEN 'High'
            ELSE 'Low'
        END AS freight_band
    FROM dbo.Orders
)
SELECT freight_band, COUNT(*) AS order_count
FROM banded
GROUP BY freight_band;""", label='Wrong order, counted by band')],
   note='Every order of $100+ also passes "$25 or more" and stops there, so nothing reaches the "High" check.')
ex(L, '9.3', 'Add a stock status to each product: "Out of stock" when units in stock is 0, "Reorder" when at or below the reorder level, otherwise "OK".', [q("""
SELECT
    ProductName,
    UnitsInStock,
    ReorderLevel,
    CASE
        WHEN UnitsInStock = 0             THEN 'Out of stock'
        WHEN UnitsInStock <= ReorderLevel THEN 'Reorder'
        ELSE 'OK'
    END AS stock_status
FROM dbo.Products;""")])
ex(L, '9.4', 'Add a shipping status to each order: "Not shipped" when there\'s no ship date, "Late" when shipped after the required date, otherwise "On time".', [q("""
SELECT
    OrderID,
    RequiredDate,
    ShippedDate,
    CASE
        WHEN ShippedDate IS NULL        THEN 'Not shipped'
        WHEN ShippedDate > RequiredDate THEN 'Late'
        ELSE 'On time'
    END AS ship_status
FROM dbo.Orders;""")])
ex(L, '9.5', 'Chain two CTEs: step 1 adds the freight band from 9.1; step 2 counts orders per band. Then add each band\'s share of all orders.', [q("""
WITH banded AS (
    SELECT
        OrderID,
        CASE
            WHEN Freight >= 100 THEN 'High'
            WHEN Freight >= 25  THEN 'Medium'
            ELSE 'Low'
        END AS freight_band
    FROM dbo.Orders
),
band_counts AS (
    SELECT freight_band, COUNT(*) AS order_count
    FROM banded
    GROUP BY freight_band
)
SELECT
    freight_band,
    order_count,
    ROUND(100.0 * order_count / (SELECT COUNT(*) FROM dbo.Orders), 2) AS pct_of_orders
FROM band_counts
ORDER BY order_count DESC;""")], check='The counts add up to 830, and the shares to 100%.')

# ---------- Lesson 10 ----------
L = 'L10'
ex(L, '10.1', 'For orders placed in 1997 only, show total freight by ship country. (Filter before grouping.)', [q("""
SELECT ShipCountry, SUM(Freight) AS total_freight
FROM dbo.Orders
WHERE OrderDate >= '1997-01-01' AND OrderDate < '1998-01-01'
GROUP BY ShipCountry
ORDER BY total_freight DESC;""")])
ex(L, '10.2', 'Show countries that received more than 50 orders. (Filter after grouping.)', [q("""
SELECT ShipCountry, COUNT(*) AS order_count
FROM dbo.Orders
GROUP BY ShipCountry
HAVING COUNT(*) > 50
ORDER BY order_count DESC;""")])
ex(L, '10.3', 'Combine both: for 1997 orders only, show countries with total freight over $1,000.', [q("""
SELECT ShipCountry, SUM(Freight) AS total_freight
FROM dbo.Orders
WHERE OrderDate >= '1997-01-01' AND OrderDate < '1998-01-01'
GROUP BY ShipCountry
HAVING SUM(Freight) > 1000
ORDER BY total_freight DESC;""")])
ex(L, '10.4', 'For each ship country, in one row: total orders, late orders, unshipped orders, and the late percentage.', [q("""
SELECT
    ShipCountry,
    COUNT(*)                                               AS total_orders,
    COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END) AS late_orders,
    COUNT(CASE WHEN ShippedDate IS NULL THEN 1 END)        AS unshipped_orders,
    ROUND(100.0 * COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END)
          / COUNT(*), 2)                                   AS late_pct
FROM dbo.Orders
GROUP BY ShipCountry
ORDER BY late_pct DESC, ShipCountry;""")], hint='COUNT(CASE WHEN ... THEN 1 END)',
   note='This divides by all orders. Dividing by COUNT(ShippedDate) (shipped only) is also defensible: choose deliberately and label it.')
ex(L, '10.5', 'For each employee, show the average freight of their USA orders only. Then add ELSE 0 and compare. Why do the averages drop?', [q("""
SELECT
    EmployeeID,
    AVG(CASE WHEN ShipCountry = 'USA' THEN Freight END)        AS avg_usa_freight,
    AVG(CASE WHEN ShipCountry = 'USA' THEN Freight ELSE 0 END) AS avg_diluted
FROM dbo.Orders
GROUP BY EmployeeID
ORDER BY EmployeeID;""")], note='With ELSE 0, every non-USA order is averaged in as $0. Without ELSE, those rows are NULL and ignored.')
ex(L, '10.6', 'From dbo.Customers, return COUNT(*), COUNT(Region) and COUNT(Fax). How many customers are missing each?', [q("""
SELECT
    COUNT(*)                 AS customers,
    COUNT(Region)            AS with_region,
    COUNT(*) - COUNT(Region) AS missing_region,
    COUNT(Fax)               AS with_fax,
    COUNT(*) - COUNT(Fax)    AS missing_fax
FROM dbo.Customers;""")])

# ---------- Challenges ----------
L = 'CH'
ex(L, 'C1', 'Order size buckets (dbo.[Order Details]). Calculate each order\'s net value (one row per order). Band orders into "Large" ($2,000+), "Medium" ($500+) and "Small". For each band, show the number of orders, total value, and share of total value.', [q("""
WITH order_values AS (
    SELECT
        OrderID,
        SUM(UnitPrice * Quantity * (1 - Discount)) AS order_value
    FROM dbo.[Order Details]
    GROUP BY OrderID
),
banded AS (
    SELECT
        OrderID,
        order_value,
        CASE
            WHEN order_value >= 2000 THEN 'Large'
            WHEN order_value >= 500  THEN 'Medium'
            ELSE 'Small'
        END AS size_band
    FROM order_values
)
SELECT
    size_band,
    COUNT(*)         AS order_count,
    SUM(order_value) AS total_value,
    ROUND(100.0 * SUM(order_value) / SUM(SUM(order_value)) OVER (), 2) AS pct_of_value
FROM banded
GROUP BY size_band
ORDER BY total_value DESC;""")], check='Order counts add up to 830, and the shares to 100%.',
   note='Aggregate to one row per order first, then band. Banding the lines would band lines, not orders: the grain question.')
ex(L, 'C2', 'Category inventory review (dbo.Products). For each category: number of products, number discontinued, total inventory value, and share of total inventory value. Keep only categories with more than 5 products.', [q("""
WITH category_stats AS (
    SELECT
        CategoryID,
        COUNT(*)                                          AS product_count,
        SUM(CASE WHEN Discontinued = 1 THEN 1 ELSE 0 END) AS discontinued_count,
        SUM(UnitPrice * UnitsInStock)                     AS inventory_value,
        100.0 * SUM(UnitPrice * UnitsInStock)
            / SUM(SUM(UnitPrice * UnitsInStock)) OVER ()  AS pct_of_inventory
    FROM dbo.Products
    GROUP BY CategoryID
)
SELECT *
FROM category_stats
WHERE product_count > 5
ORDER BY inventory_value DESC;""")], hint='Should the share be calculated before or after the "more than 5" filter?',
   note='The share is calculated before the filter, so it stays a share of the whole inventory. Discontinued is a bit type, which SQL Server can\'t SUM directly, so the CASE converts it.')
ex(L, 'C3', 'Employee scorecard (dbo.Orders). For each employee: total orders, late-shipment percentage, average days to ship (shipped orders only), and total freight. Sort by late percentage, worst first.', [q("""
SELECT
    EmployeeID,
    COUNT(*) AS total_orders,
    ROUND(100.0 * COUNT(CASE WHEN ShippedDate > RequiredDate THEN 1 END)
          / NULLIF(COUNT(ShippedDate), 0), 2)        AS late_pct_of_shipped,
    AVG(DATEDIFF(day, OrderDate, ShippedDate) * 1.0) AS avg_days_to_ship,
    SUM(Freight)                                     AS total_freight
FROM dbo.Orders
GROUP BY EmployeeID
ORDER BY late_pct_of_shipped DESC;""")], hint='Unshipped orders: should they count as late?',
   note='Unshipped orders aren\'t late yet, so the late percentage uses shipped orders as the denominator. DATEDIFF returns whole numbers, so * 1.0 stops AVG from rounding down.')
