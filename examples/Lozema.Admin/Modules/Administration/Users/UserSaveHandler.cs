using Lozema.Admin.Host.Identity;

namespace Lozema.Admin.Administration;

public interface IUserSaveHandler : ISaveHandlerAsync<UserRow>;

/// <summary>Adds people and changes their accounts. People are switched off and never deleted, so their name stays on what they did.</summary>
public sealed class UserSaveHandler(IRequestContext context, AccessRules rules, NewPassword password, IPasswordHashService hashes,
    IAccountSessionManager sessions) : SaveRequestHandlerAsync<UserRow>(context), IUserSaveHandler
{
    private bool NewPassword => IsCreate || !string.IsNullOrEmpty(Row.Password);

    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        await base.ValidateRequestAsync(cancellationToken);
        if (IsUpdate && rules.IsActor(Old!.UserId!.Value))
        {
            // The own password is changed on the account page, which asks for the current one.
            if (NewPassword || Row.IsActive != Old.IsActive)
                throw new ValidationError("OwnAccess", null, AccessTexts.OwnAccess.ToString(Localizer));
        }
        else if (IsUpdate)
        {
            rules.BeginPerson(UnitOfWork, Old!.UserId!.Value);
        }

        if (!UserNames.IsValid(Row.Username))
            throw new ValidationError("InvalidUsername", nameof(UserRow.Username), AccessTexts.InvalidUsername.ToString(Localizer));
        if (Row.IsActive is not (null or 0 or 1))
            throw new ValidationError("InvalidIsActive", nameof(UserRow.IsActive), "IsActive is 0 or 1.");
        if (NewPassword)
            password.Validate(Row.Password, Row.Username);

        var fields = UserRow.Fields;
        var normalized = BaseUserRetrieveService.NormalizeUsername(Row.Username!);
        if (await Connection.ExistsAsync<UserRow>(fields.NormalizedUsername == normalized & fields.UserId != (Row.UserId ?? 0), cancellationToken))
            throw new ValidationError("UniqueViolation", nameof(UserRow.Username), AccessTexts.UsernameTaken.ToString(Localizer));
        if (Row.Email.TrimToNull() is string email
            && await Connection.ExistsAsync<UserRow>(fields.NormalizedEmail == BaseUserRetrieveService.NormalizeEmail(email) & fields.UserId != (Row.UserId ?? 0), cancellationToken))
            throw new ValidationError("UniqueViolation", nameof(UserRow.Email), AccessTexts.EmailTaken.ToString(Localizer));
    }

    protected override async Task SetInternalFieldsAsync(CancellationToken cancellationToken = default)
    {
        await base.SetInternalFieldsAsync(cancellationToken);
        if (IsCreate)
        {
            Row.Source = UserRow.OwnSource;
            Row.IsActive = 1;
        }
        Row.Email = Row.Email.TrimToNull();
        Row.NormalizedUsername = BaseUserRetrieveService.NormalizeUsername(Row.Username!);
        Row.NormalizedEmail = Row.Email is null ? null : BaseUserRetrieveService.NormalizeEmail(Row.Email);
        if (NewPassword)
        {
            (Row.PasswordHash, Row.PasswordSalt) = hashes.Hash(Row.Password!);
            Row.MustChangePassword = true;
        }
    }

    protected override async Task AfterSaveAsync(CancellationToken cancellationToken = default)
    {
        await base.AfterSaveAsync(cancellationToken);
        Cache.InvalidateOnCommit(UnitOfWork, UserRow.Fields);
        if (IsCreate || rules.IsActor(Row.UserId!.Value))
            return;
        rules.FinishPerson(UnitOfWork, Row.UserId!.Value);
        if (NewPassword)
        {
            var id = Row.UserId.Value.ToString(System.Globalization.CultureInfo.InvariantCulture);
            UnitOfWork.OnCommit += () => sessions.EndAll(id, AccountSessionEndReason.PasswordChanged);
        }
    }
}
