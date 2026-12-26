using Serenity.Data;
using Serenity.Services;

namespace Shop;

/// <summary>The conditions of the page arrive as <c>request.Criteria</c>, made with <c>toCriteria</c>. The framework refuses a field that the row does not have, and one that the person may not read.</summary>
public static class OrderFilters
{
    public static BaseCriteria? Of(ListRequest request, int ownerId)
    {
        // What the person asked for never widens what the person may see.
        var own = new Criteria("OwnerId") == ownerId;
        return request.Criteria is { IsEmpty: false } asked ? own & asked : own;
    }
}
