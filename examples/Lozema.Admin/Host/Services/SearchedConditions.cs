using System.Text;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Host.Services;

/// <summary>
/// The conditions that a reader set on a list. "Contains" on a text follows the Arabic rules of the search box. Which fields may be named
/// is decided by the class below, as for every other condition.
/// </summary>
internal sealed class SearchedConditions(IRow row, IPermissionService permissions, ISqlDialect dialect, bool lookupAccessMode, Func<IField, BaseCriteria> toCriteria, Func<Field, bool> allowFilterField)
    : CriteriaFieldExpressionReplacer(row, permissions, lookupAccessMode, dialect, toCriteria, allowFilterField)
{
    protected override BaseCriteria VisitBinary(BinaryCriteria criteria)
    {
        ArgumentNullException.ThrowIfNull(criteria);
        return criteria is { Operator: CriteriaOperator.Like, LeftOperand: Criteria name, RightOperand: ValueCriteria { Value: string mask } }
            && FindField(name.Expression) is StringField && Contained(mask, criteria.LikeEscapeChar) is { } text
            ? new Contains(Visit(name), text)
            : base.VisitBinary(criteria);
    }

    /// <summary>The text of a mask such as %text%, or null when it means something else.</summary>
    internal static string? Contained(string mask, char? escape)
    {
        if (mask.Length < 3 || mask[0] != '%' || mask[^1] != '%')
            return null;
        var text = new StringBuilder();
        for (var at = 1; at < mask.Length - 1; at++)
        {
            if (mask[at] == escape)
            {
                if (++at == mask.Length - 1)
                    return null;
            }
            else if (mask[at] is '%' or '_')
            {
                return null;
            }

            text.Append(mask[at]);
        }

        return text.ToString();
    }

    private sealed class Contains(BaseCriteria field, string text) : BaseCriteria
    {
        public override void ToString(StringBuilder sb, IQueryWithParams query)
        {
            sb.Append(ArabicSearch.TextFunction).Append('(');
            field.ToString(sb, query);
            sb.Append(") LIKE ").Append(ArabicSearch.PatternFunction).Append('(').Append(query.AddParam(text).Name).Append(')');
        }
    }
}
