using System.Security.Cryptography;

namespace Lozema.Admin.Host.Identity;

public static class Passwords
{
    /// <summary>A new random password that passes the rules, without letters that are easily confused.</summary>
    public static string Random() =>
        RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", 20) + "-a7K";
}
