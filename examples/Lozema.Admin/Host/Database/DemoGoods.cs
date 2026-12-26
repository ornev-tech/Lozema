using Lozema.Admin.Administration;
using Lozema.Admin.Migrations;
using Lozema.Admin.Sales;

namespace Lozema.Admin.Host.Database;

/// <summary>Invented products and orders, the same as in the approved preview: no real company, person, product or order.</summary>
internal static class DemoGoods
{
    public const int OrderCount = 520;

    private static readonly (string Letters, string ArabicName, string EnglishName, (string ArabicName, string? EnglishName, decimal Price)[] Products)[] Categories =
    [
        ("FU", "أثاث مكتبي", "Office furniture",
        [
            ("كرسي مكتب متحرك", "Swivel chair", 640m),
            ("كرسي زوار", null, 310m),
            ("مكتب قابل للرفع", "Standing desk", 1890m),
            ("طاولة اجتماعات", "Meeting table", 2750m),
            ("خزانة ملفات بأربعة أدراج", "Four-drawer cabinet", 890m),
            ("رف جداري خشبي", "Wooden wall shelf", 175m),
            ("لوح تقسيم مكتبي", "Desk divider", 240m),
            ("مسند قدمين", "Footrest", 95m),
            ("طاولة جانبية", "Side table", 260m),
        ]),
        ("PA", "ورق وقرطاسية", "Paper and stationery",
        [
            ("ورق طباعة A4", "A4 paper", 22.5m),
            ("دفتر ملاحظات مسطر", "Ruled notebook", 14m),
            ("أقلام حبر أزرق، 12 قلمًا", "Blue pens, pack of 12", 18m),
            ("مجلد أوراق عريض", "Wide binder", 16.75m),
            ("ملصقات ملاحظات", "Sticky notes", 9.5m),
            ("مقص مكتبي", "Office scissors", 12m),
            ("دباسة معدنية", "Metal stapler", 34m),
            ("ظروف بيضاء، 50 ظرفًا", "White envelopes, pack of 50", 19m),
            ("مسطرة 30 سم", "Ruler, 30 cm", 4.5m),
        ]),
        ("TE", "أجهزة وملحقات", "Devices and accessories",
        [
            ("لوحة مفاتيح عربية", "Arabic keyboard", 149m),
            ("فأرة لاسلكية", "Wireless mouse", 79m),
            ("شاشة 27 بوصة", "27-inch monitor", 1120m),
            ("حامل حاسوب محمول", "Laptop stand", 135m),
            ("سماعة رأس بميكروفون", "Headset with microphone", 210m),
            ("كاميرا اجتماعات", "Conference camera", 690m),
            ("موزع USB-C بسبعة منافذ", "USB-C hub, 7 ports", 165m),
            ("قارئ باركود", "Barcode scanner", 345m),
            ("حقيبة حاسوب", "Laptop bag", 128m),
        ]),
        ("LI", "إضاءة وكهرباء", "Lighting and power",
        [
            ("مصباح مكتب LED", "LED desk lamp", 118m),
            ("شريط إضاءة 5 أمتار", "Light strip, 5 m", 86m),
            ("مصباح سقف دائري", "Round ceiling light", 155m),
            ("توصيلة كهرباء بست فتحات", "Six-way power strip", 58m),
            ("بطارية احتياطية", "Backup battery", 420m),
            ("مؤقت كهربائي", "Plug timer", 37m),
            ("سلك تمديد 10 أمتار", "Extension cord, 10 m", 64m),
            ("كشاف طوارئ", "Emergency light", 98m),
        ]),
        ("KI", "ضيافة ومطبخ", "Kitchen and hospitality",
        [
            ("غلاية ماء كهربائية", "Electric kettle", 129m),
            ("دلة قهوة عربية", "Arabic coffee pot", 185m),
            ("فناجين قهوة، 12 فنجانًا", "Coffee cups, set of 12", 74m),
            ("أكواب زجاجية، 6 أكواب", "Glasses, set of 6", 45m),
            ("صينية تقديم", "Serving tray", 68m),
            ("آلة تحضير القهوة", null, 980m),
            ("حافظة تمر خشبية", "Wooden date box", 52m),
            ("مبرد ماء", "Water cooler", 760m),
            ("مناديل ورقية", "Paper napkins", 11m),
        ]),
        ("CL", "تنظيف وسلامة", "Cleaning and safety",
        [
            ("منظف أسطح متعدد الاستخدام", "Multi-surface cleaner", 17.5m),
            ("معقم يدين 500 مل", "Hand sanitizer, 500 ml", 21m),
            ("قفازات واقية، 100 قفاز", "Protective gloves, 100", 33m),
            ("سلة مهملات بغطاء", "Bin with lid", 88m),
            ("حقيبة إسعافات أولية", "First aid kit", 142m),
            ("طفاية حريق", "Fire extinguisher", 230m),
            ("لوحة أرضية مبللة", "Wet floor sign", 39m),
            ("مكنسة كهربائية", "Vacuum cleaner", 870m),
        ]),
        ("PA", "تغليف وشحن", "Packing and shipping",
        [
            ("صندوق شحن متوسط", "Medium shipping box", 6.25m),
            ("شريط لاصق شفاف", "Clear tape", 5m),
            ("فقاعات تغليف 50 مترًا", "Bubble wrap, 50 m", 72m),
            ("ملصقات عناوين", "Address labels", 28m),
            ("ميزان طرود رقمي", "Digital parcel scale", 265m),
            ("قاطع كرتون", "Box cutter", 13m),
            ("عربة نقل يدوية", "Hand truck", 390m),
            ("أكياس شحن مبطنة", "Padded mailers", 31m),
        ]),
        ("DE", "ديكور ومساحات", "Decor and spaces",
        [
            ("سجادة ممر", "Hallway rug", 340m),
            ("ساعة حائط بأرقام عربية", "Wall clock, Arabic numerals", 96m),
            ("نبتة مكتبية صناعية", "Artificial desk plant", 59m),
            ("لوحة بيضاء 120 × 90", "Whiteboard, 120 × 90", 275m),
            ("ستارة معتمة", "Blackout curtain", 320m),
            ("إطار صور خشبي", "Wooden frame", 42m),
            ("لوح إعلانات فلين", "Cork board", 84m),
            ("مبخرة خشبية", "Wooden incense burner", 67m),
        ]),
    ];

    private static readonly string[] Companies = ["مؤسسة الواحة", "مكتبة الركن", "شركة النخيل للضيافة", "مدارس الأفق", "عيادات الشروق", "مقهى البيت", "Blue Harbor Ltd", "شركة سند للخدمات", "Studio 45", "مركز المدى للتدريب"];
    private static readonly string[] FirstNames = ["نورة", "خالد", "ليلى", "سامي", "هند", "ماجد", "ريم", "يوسف", "دانة", "طارق", "سلمى", "عمر"];
    private static readonly string[] LastNames = ["الراشد", "الفارس", "السالم", "النجار", "البدر", "الحداد", "الزين", "المطيري"];

    private static readonly int[] Stocks = [0, 3, 5, 8, 24, 57, 96, 131, 180, 260, 315];

    /// <summary>So that there is something to choose between when goods move and when an order ships.</summary>
    private const string SecondWarehouse = """
        INSERT INTO "Warehouses" ("Code", "ArabicName", "EnglishName", "InsertDate", "InsertUserId") VALUES ('JED-1', 'مستودع جدة', 'Jeddah warehouse', now(), 0);
        INSERT INTO "WarehouseStock" ("ProductId", "WarehouseId", "OnHand")
        SELECT "ProductId", "WarehouseId", 20 FROM "Products", "Warehouses" WHERE "Warehouses"."Code" = 'JED-1' AND "ProductId" % 3 = 0;
        INSERT INTO "StockMovements" ("Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter")
        SELECT 'opening', p."ProductId", p."Code", p."ArabicName", w."WarehouseId", 20, 0, 20, 0 FROM "WarehouseStock" s JOIN "Warehouses" w USING ("WarehouseId") JOIN "Products" p USING ("ProductId")
        WHERE w."Code" = 'JED-1' ORDER BY p."ProductId";
        """;

    /// <summary>What was delivered is paid, and so is an order by card from its confirmation on.</summary>
    private const string Payments = """
        INSERT INTO "OrderPayments" ("OrderId", "Method", "Amount", "PaidOn", "Reference", "InsertDate", "InsertUserId")
        SELECT o."OrderId", o."Payment", o."Total", o."OrderDate"::date, 'DEMO-' || o."OrderId", o."OrderDate", 0
        FROM "Orders" o WHERE o."Status" = 'done' OR o."Payment" = 'card' AND o."Status" IN ('confirmed', 'packing', 'shipped') ORDER BY o."OrderId";
        """;

    /// <summary>Groups of categories, without products of their own.</summary>
    private static readonly (string ArabicName, string EnglishName, string[] Letters)[] Groups =
    [
        ("المكتب", "Office", ["FU", "PA", "TE"]),
        ("المبنى", "Building", ["LI", "CL", "DE"]),
    ];

    public static void Add(System.Data.IDbConnection connection, DateTime now)
    {
        var ids = new List<(string Letters, int Id)>();
        var products = new List<(int Id, decimal Price)>();
        foreach (var category in Categories)
        {
            var categoryId = (int)connection.InsertAndGetID(new CategoryRow
            {
                ArabicName = category.ArabicName,
                EnglishName = category.EnglishName,
                InsertDate = now,
                InsertUserId = UserRow.SystemUserId,
            })!.Value;
            ids.Add((category.Letters, categoryId));
            foreach (var (arabic, english, price) in category.Products)
            {
                var n = products.Count + 1;
                var id = (int)connection.InsertAndGetID(new ProductRow
                {
                    Code = $"{category.Letters}-{1000 + n * 7}",
                    ArabicName = arabic,
                    EnglishName = english,
                    CategoryId = categoryId,
                    Status = n % 17 == 0 ? ProductStatus.Stopped : n % 11 == 0 ? ProductStatus.Draft : ProductStatus.Active,
                    Price = price,
                    Cost = decimal.Round(price * (55 + n * 7 % 20) / 100, 2),
                    TaxRate = 15,
                    LowStockLimit = 10,
                    AvailableSince = now.Date.AddDays(-20 - n * 37 % 680),
                    InsertDate = now.AddDays(-n * 11 % 40),
                    InsertUserId = UserRow.SystemUserId,
                })!.Value;
                // As a database from before the warehouses has it. CarryOver below takes it from here.
                connection.Execute("""UPDATE "Products" SET "Stock" = @stock WHERE "ProductId" = @id""", new { id, stock = Stocks[n * 5 % Stocks.Length] });
                products.Add((id, price));
            }
        }

        foreach (var (arabic, english, letters) in Groups)
        {
            var group = (int)connection.InsertAndGetID(new CategoryRow { ArabicName = arabic, EnglishName = english, InsertDate = now, InsertUserId = UserRow.SystemUserId })!.Value;
            foreach (var below in letters.Select(one => ids.First(known => known.Letters == one)))
                connection.Execute("""UPDATE "Categories" SET "ParentId" = @group WHERE "CategoryId" = @id""", new { group, id = below.Id });
        }

        var statuses = new List<(int Id, string Status)>();
        for (var i = 0; i < OrderCount; i++)
        {
            // The oldest first, so that the numbers grow with the dates. The latest are from today.
            var days = (OrderCount - 1 - i) * 7 / 10;
            var lines = Enumerable.Range(0, 1 + i * 7 % 4).Select(line => products[(i * 31 + line * 17) % products.Count])
                .Select((product, line) => new OrderLineRow
                {
                    ProductId = product.Id,
                    Quantity = 1 + (i * 3 + line) % (product.Price > 500 ? 3 : 20),
                    Price = product.Price,
                }).ToList();
            var orderId = (int)connection.InsertAndGetID(new OrderRow
            {
                CustomerName = i % 2 == 0 ? Companies[i / 2 % Companies.Length] : $"{FirstNames[i % FirstNames.Length]} {LastNames[i / 3 % LastNames.Length]}",
                OrderDate = now.AddDays(-days).AddMinutes(-(OrderCount - i) * 47 % 600),
                Status = OrderStatus.New,
                Payment = (i % 3) switch { 0 => Payment.Card, 1 => Payment.Transfer, _ => Payment.Cash },
                Total = decimal.Round(lines.Sum(line => line.Quantity!.Value * line.Price!.Value) * 1.15m, 2, MidpointRounding.AwayFromZero),
                InsertDate = now,
                InsertUserId = UserRow.SystemUserId,
            })!.Value;
            foreach (var line in lines)
            {
                line.OrderId = orderId;
                connection.Insert(line);
            }
            statuses.Add((orderId, days < 3 ? (i % 3) switch { 0 => OrderStatus.Packing, 1 => OrderStatus.New, _ => OrderStatus.Confirmed }
                : days < 9 ? (i % 3 == 0 ? OrderStatus.Packing : OrderStatus.Shipped)
                : i % 6 == 0 ? OrderStatus.Cancelled : OrderStatus.Done));
        }
        // The amounts of an order stay from its confirmation on, so they are complete before it.
        connection.Execute(M202612240710_OrderMoney.LineTax);
        foreach (var (id, status) in statuses)
            connection.Execute("""UPDATE "Orders" SET "Status" = @status WHERE "OrderId" = @id""", new { id, status });
        connection.Execute(M202612240200_Inventory.CarryOver);
        connection.Execute(M202612240710_OrderMoney.CarryOver);
        connection.Execute(Payments);
        connection.Execute(SecondWarehouse);
    }
}
