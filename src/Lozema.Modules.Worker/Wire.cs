using System.Buffers.Binary;
using System.Text.Json;

namespace Lozema.Modules.Worker;

/// <summary>What the application and the process of a module say to each other.</summary>
internal enum WireKind
{
    /// <summary>From the application: how to begin. The next frame is the package.</summary>
    Begin,
    /// <summary>From the module: it runs and offers this.</summary>
    Ready,
    /// <summary>From the application: a call.</summary>
    Call,
    /// <summary>From the application: nobody waits for this call any more.</summary>
    Cancel,
    /// <summary>From the module: the answer to a call.</summary>
    Reply,
    /// <summary>From the module: something that the person can put right.</summary>
    Problem,
    /// <summary>In both directions: it did not work.</summary>
    Failed,
    /// <summary>From the module: it needs something from the application during a call. Its name is one of <see cref="WireAsks"/>.</summary>
    Ask,
    /// <summary>From the application: what the module asked for.</summary>
    Answer,
    /// <summary>From the module: a line for the log.</summary>
    Log,
}

/// <summary>What a module can ask for.</summary>
internal static class WireAsks
{
    public const string Database = "database";
    public const string Publish = "publish";
    public const string ReadSetting = "read-setting";
    public const string WriteSetting = "write-setting";
    public const string Network = "network";
}

/// <summary>Names of failures that a module can tell from others. They stand in <see cref="WireMessage.Name"/>.</summary>
internal static class WireFailures
{
    /// <summary>The data is a <see cref="DatabaseFailure"/>.</summary>
    public const string Database = "database";
    public const string Network = "network";
}

internal sealed record DatabaseFailure(string Code, string? Constraint);

/// <param name="Call">The number of the call that it belongs to.</param>
/// <param name="Ask">The number of the question inside this call.</param>
internal sealed record WireMessage(WireKind Kind, int Call = 0, int Ask = 0, string? Name = null, JsonElement? Data = null, string? Text = null);

/// <summary>Messages as JSON over a pipe, each with its length in front.</summary>
/// <param name="longestIn">The longest message that is read. Whoever sends a longer one is not listened to any more.</param>
/// <param name="longestOut">The longest message that may be sent.</param>
internal sealed class Wire(Stream from, Stream to, int longestIn, int longestOut) : IDisposable
{
    /// <summary>To a module: a package and the rows of its queries fit.</summary>
    public const int LongestToModule = 64_000_000;
    /// <summary>From a module, whose messages the application must hold in its own memory.</summary>
    public const int LongestFromModule = 16_000_000;
    private readonly SemaphoreSlim turn = new(1, 1);

    public static JsonElement ToJson<T>(T value) => JsonSerializer.SerializeToElement(value, ModuleJson.Options);

    public Task WriteAsync(WireMessage message, CancellationToken cancellationToken) => WriteFrameAsync(JsonSerializer.SerializeToUtf8Bytes(message, ModuleJson.Options), cancellationToken);

    public async Task WriteFrameAsync(ReadOnlyMemory<byte> frame, CancellationToken cancellationToken)
    {
        if (frame.Length > longestOut)
            throw new InvalidDataException($"A message of {frame.Length} bytes is too long.");
        var length = new byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(length, frame.Length);
        await turn.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            // Never stopped halfway, or the other side reads nonsense from then on. When nobody reads, the process is ended, which ends this too.
            await to.WriteAsync(length, CancellationToken.None).ConfigureAwait(false);
            await to.WriteAsync(frame, CancellationToken.None).ConfigureAwait(false);
            await to.FlushAsync(CancellationToken.None).ConfigureAwait(false);
        }
        finally
        {
            turn.Release();
        }
    }

    /// <summary>The next message. Null at the end. Throws for anything that is not a message, because the other side may be hostile.</summary>
    public WireMessage? Read()
    {
        if (ReadFrame() is not { } frame)
            return null;
        try
        {
            return JsonSerializer.Deserialize<WireMessage>(frame, ModuleJson.Strict) ?? throw new InvalidDataException("An empty message.");
        }
        catch (JsonException error)
        {
            throw new InvalidDataException("A message that nobody can read.", error);
        }
    }

    public byte[]? ReadFrame()
    {
        var length = new byte[4];
        if (from.ReadAtLeast(length, 4, throwOnEndOfStream: false) < 4)
            return null;
        var size = BinaryPrimitives.ReadInt32LittleEndian(length);
        if (size < 0 || size > longestIn)
            throw new InvalidDataException($"A message of {size} bytes is too long.");
        // In parts: a number alone must not take memory.
        using var frame = new MemoryStream();
        var part = new byte[Math.Min(size, 81920)];
        while (frame.Length < size)
        {
            var read = from.Read(part, 0, (int)Math.Min(part.Length, size - frame.Length));
            if (read == 0)
                return null;
            frame.Write(part, 0, read);
        }
        return frame.ToArray();
    }

    public void Dispose() => turn.Dispose();
}
