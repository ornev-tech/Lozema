using System.Security.Cryptography;
using System.Text;
using Lozema.Admin.Administration;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// What a new password must be. Its length, from the settings, is what makes it strong. On top of that it is none of the 20,000 most used long passwords
/// that were ever stolen, and does not stand on the own username or the name of the application. It may be in any script, with any signs.
/// </summary>
public sealed class NewPassword(IPasswordStrengthValidator strength, ITextLocalizer texts)
{
    private const int MarkBytes = 6;
    /// <summary>So much must be left without the words that somebody would guess first.</summary>
    private const int OwnPart = 8;
    private const int DifferentSigns = 5;

    /// <summary>Six bytes of the SHA-256 of each known password, sorted. build/common-passwords.mjs makes the file.</summary>
    private static readonly byte[] Known = ReadKnown();

    /// <summary>Throws with the reason in the language of the reader.</summary>
    public void Validate(string? password, string? username)
    {
        password ??= "";
        if (password.Length > PasswordSignIn.LongestPassword)
            throw new ValidationError("PasswordTooLong", "Password", AccountTexts.PasswordTooLong.ToString(texts));
        strength.Validate(password);
        if (IsKnown(password) || password.Distinct().Count() < DifferentSigns)
            throw new ValidationError("PasswordIsKnown", "Password", AccountTexts.PasswordIsKnown.ToString(texts));
        if (Without(Without(password, username), "lozema").Length < OwnPart)
            throw new ValidationError("PasswordHasName", "Password", AccountTexts.PasswordHasName.ToString(texts));
    }

    private static string Without(string password, string? word) =>
        string.IsNullOrEmpty(word) ? password : password.Replace(word, "", StringComparison.OrdinalIgnoreCase);

    private static bool IsKnown(string password)
    {
#pragma warning disable CA1308 // The list is in small letters.
        ReadOnlySpan<byte> mark = SHA256.HashData(Encoding.UTF8.GetBytes(password.ToLowerInvariant())).AsSpan(0, MarkBytes);
#pragma warning restore CA1308
        var (low, high) = (0, Known.Length / MarkBytes - 1);
        while (low <= high)
        {
            var middle = (low + high) / 2;
            var order = mark.SequenceCompareTo(Known.AsSpan(middle * MarkBytes, MarkBytes));
            if (order == 0)
                return true;
            if (order < 0)
                high = middle - 1;
            else
                low = middle + 1;
        }
        return false;
    }

    private static byte[] ReadKnown()
    {
        using var file = typeof(NewPassword).Assembly.GetManifestResourceStream("common-passwords.bin")
            ?? throw new InvalidOperationException("common-passwords.bin is not part of the program.");
        var marks = new byte[file.Length];
        file.ReadExactly(marks);
        return marks;
    }
}
