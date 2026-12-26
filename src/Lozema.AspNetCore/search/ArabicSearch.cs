namespace Lozema.AspNetCore.Search;

/// <summary>
/// Arabic search and order in PostgreSQL. The functions take the same steps as src/Lozema.Core/text/normalize.ts, and both run
/// src/Lozema.Core/text/cases.json, so a text that the browser finds is found by the server too.
/// </summary>
public static class ArabicSearch
{
    /// <summary>The searching copy of a text. An index on it must be written exactly as the search is: lozema_search_text("Column").</summary>
    public const string TextFunction = "lozema_search_text";

    /// <summary>One typed word as a LIKE pattern that finds it anywhere, with %, _ and \ taken as they are.</summary>
    public const string PatternFunction = "lozema_search_pattern";

    /// <summary>The order for columns that people read, such as names: آدم، أحمد، احمد، إيمان، بدر.</summary>
    public const string Collation = "ar-x-icu";

    /// <summary>
    /// For a migration. Never change this text, because indexes hold what it returned: add a second version, and a migration that
    /// creates it and then runs REINDEX.
    /// </summary>
    public const string CreateFunctionsVersion1 = """
        CREATE FUNCTION lozema_search_text(original text) RETURNS text
        LANGUAGE sql IMMUTABLE PARALLEL SAFE
        RETURN btrim(lower(translate(
            regexp_replace(
                normalize(
                    regexp_replace(
                        regexp_replace(original, E'[\t-\r\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]', ' ', 'g'),
                        E'[\u064B-\u065F\u0670\u061C\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]', '', 'g'),
                    NFKC),
                E'[\u064B-\u065F\u0670\u061C\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]', '', 'g'),
            'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫',
            'اااايهوي01234567890123456789.') COLLATE "und-x-icu"), ' ');

        CREATE FUNCTION lozema_search_pattern(word text) RETURNS text
        LANGUAGE sql IMMUTABLE PARALLEL SAFE
        RETURN '%' || regexp_replace(lozema_search_text(word), E'([\\\\%_])', E'\\\\\\1', 'g') || '%';
        """;

    /// <summary>
    /// The same results as version 1, about three times as fast for texts of plain Arabic and Latin letters, which skip the steps
    /// that they do not need. PostgreSQL calls it again for every row that an index finds. Because the results are the same,
    /// indexes stay as they are: ManyRowsTests compares both versions over every character of Unicode.
    /// </summary>
    public const string ReplaceTextFunctionVersion2 = """
        CREATE OR REPLACE FUNCTION lozema_search_text(original text) RETURNS text
        LANGUAGE sql IMMUTABLE PARALLEL SAFE
        RETURN CASE WHEN original ~ E'[^ -~\u0621-\u063A\u0641-\u064A]' THEN
            btrim(lower(translate(
                regexp_replace(
                    normalize(
                        regexp_replace(
                            regexp_replace(original, E'[\t-\r\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]', ' ', 'g'),
                            E'[\u064B-\u065F\u0670\u061C\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]', '', 'g'),
                        NFKC),
                    E'[\u064B-\u065F\u0670\u061C\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]', '', 'g'),
                'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫',
                'اااايهوي01234567890123456789.') COLLATE "und-x-icu"), ' ')
        ELSE btrim(lower(translate(original, 'أإآىةؤئ', 'ااايهوي') COLLATE "und-x-icu"), ' ') END
        """;

    public const string DropFunctionsVersion1 = """
        DROP FUNCTION lozema_search_pattern(text);
        DROP FUNCTION lozema_search_text(text);
        """;

    /// <summary>The words of a search. Every one of them must be found.</summary>
    public static IReadOnlyList<string> Words(string? typed) => (typed ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
}
