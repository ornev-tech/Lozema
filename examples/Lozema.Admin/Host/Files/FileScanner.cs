using System.Buffers.Binary;
using System.Net.Sockets;
using System.Text;

namespace Lozema.Admin.Host.Files;

/// <param name="Found">The name of what is in the file, or null when nothing was found.</param>
public sealed record ScanResult(string? Found)
{
    public bool IsClean => Found is null;
}

/// <summary>
/// SEC-12. Looks for viruses in files that people send. Every part that keeps files other than checked pictures asks it, and accepts none
/// of them while <see cref="IsOn"/> is false.
/// </summary>
public interface IFileScanner
{
    bool IsOn { get; }

    /// <summary>Throws an <see cref="IOException"/> when no answer came. The caller then refuses the file.</summary>
    ScanResult Scan(byte[] content);
}

/// <summary>
/// ClamAV, a free scanner that runs beside the application, asked over its INSTREAM command. <c>Files:Scanner</c> is its address, such as
/// <c>127.0.0.1:3310</c>. The files leave only for that address.
/// </summary>
public sealed class ClamScanner(IConfiguration settings) : IFileScanner
{
    private const int OnePart = 65_536;
    private static readonly TimeSpan Longest = TimeSpan.FromSeconds(30);

    private readonly (string Host, int Port)? address = Read(settings["Files:Scanner"]);

    public bool IsOn => address is not null;

    public ScanResult Scan(byte[] content)
    {
        ArgumentNullException.ThrowIfNull(content);
        var (host, port) = address ?? throw new InvalidOperationException("Files:Scanner is not set.");
        string answer;
        try
        {
            using var client = new TcpClient { SendTimeout = (int)Longest.TotalMilliseconds, ReceiveTimeout = (int)Longest.TotalMilliseconds };
            if (!client.ConnectAsync(host, port).Wait(TimeSpan.FromSeconds(5)))
                throw new IOException("The file scanner does not answer.");
            using var stream = client.GetStream();
            stream.Write("zINSTREAM\0"u8);
            Span<byte> length = stackalloc byte[4];
            for (var at = 0; at < content.Length; at += OnePart)
            {
                var part = content.AsSpan(at, Math.Min(OnePart, content.Length - at));
                BinaryPrimitives.WriteInt32BigEndian(length, part.Length);
                stream.Write(length);
                stream.Write(part);
            }
            BinaryPrimitives.WriteInt32BigEndian(length, 0);
            stream.Write(length);
            using var reader = new StreamReader(stream, Encoding.UTF8);
            answer = reader.ReadToEnd().TrimEnd('\0', '\n');
        }
        catch (Exception exception) when (exception is SocketException or AggregateException)
        {
            throw new IOException("The file scanner does not answer.", exception);
        }
        const string start = "stream: ", found = " FOUND";
        return answer == start + "OK" ? new(null)
            : answer.StartsWith(start, StringComparison.Ordinal) && answer.EndsWith(found, StringComparison.Ordinal) && answer.Length > start.Length + found.Length ? new(answer[start.Length..^found.Length])
            : throw new IOException($"The file scanner did not check the file: {(answer.Length == 0 ? "no answer" : answer)}");
    }

    private static (string, int)? Read(string? address)
    {
        if (string.IsNullOrWhiteSpace(address))
            return null;
        var colon = address.LastIndexOf(':');
        return colon > 0 && int.TryParse(address[(colon + 1)..], NumberStyles.None, CultureInfo.InvariantCulture, out var port) && port is > 0 and < 65_536 ? (address[..colon].Trim('[', ']'), port)
            : throw new InvalidOperationException("Files:Scanner is a host and a port, such as 127.0.0.1:3310.");
    }
}
