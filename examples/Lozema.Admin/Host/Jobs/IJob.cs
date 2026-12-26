namespace Lozema.Admin.Host.Jobs;

/// <summary>
/// Work that the server does by itself. Register it with <c>AddSingleton&lt;IJob, …&gt;</c>. It runs on one server at a time, and it must
/// do no harm when it runs again after it was stopped half way.
/// </summary>
public interface IJob
{
    /// <summary>Stored with every run, so it never changes.</summary>
    string Key { get; }
    /// <summary>Read on each call, because the framework puts the translated texts into the fields later.</summary>
    LocalText Name { get; }
    LocalText About { get; }
    /// <summary>What came of a run, with <c>{0}</c> for the number that <see cref="RunAsync"/> returned.</summary>
    LocalText Result { get; }
    /// <summary>From one start to the next. The runner looks once a minute.</summary>
    TimeSpan Every { get; }
    /// <summary>A job that is off does not start by itself. A person may still start it.</summary>
    bool IsOn => true;
    /// <summary>Returns how many records it handled.</summary>
    Task<int> RunAsync(CancellationToken cancellationToken);
}
