using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Lozema.Admin.Tests;

/// <summary>A mail server that keeps every letter in memory. It speaks as much SMTP as a letter needs, on a free port of this machine.</summary>
public sealed class MailServerForTests : IAsyncDisposable
{
    private readonly TcpListener listener = new(IPAddress.Loopback, 0);
    private readonly CancellationTokenSource stop = new();
    private readonly Task work;

    public MailServerForTests()
    {
        listener.Start();
        work = AcceptAsync();
    }

    public int Port => ((IPEndPoint)listener.LocalEndpoint).Port;

    /// <summary>Each letter as it came over the wire.</summary>
    public ConcurrentQueue<string> Letters { get; } = new();

    /// <summary>What the server answers to an address. "250 OK" takes it.</summary>
    public string AnswerToRecipient { get; set; } = "250 OK";

    /// <summary>What happens between the end of a letter and the answer that it was taken.</summary>
    public Func<Task>? BeforeAnswer { get; set; }

    /// <summary>Whether it answers when the other side says goodbye.</summary>
    public bool SaysGoodbye { get; set; } = true;

    private async Task AcceptAsync()
    {
        try
        {
            while (true)
                _ = SpeakAsync(await listener.AcceptTcpClientAsync(stop.Token));
        }
        catch (Exception error) when (error is OperationCanceledException or SocketException or ObjectDisposedException)
        {
            // The test is over.
        }
    }

    private async Task SpeakAsync(TcpClient client)
    {
        using (client)
        {
            try
            {
                await using var stream = client.GetStream();
                using var reader = new StreamReader(stream, Encoding.Latin1);
                await using var writer = new StreamWriter(stream, Encoding.Latin1) { NewLine = "\r\n", AutoFlush = true };
                await writer.WriteLineAsync("220 test");
                while (await reader.ReadLineAsync(stop.Token) is string line)
                {
                    var verb = line.Split(' ', ':')[0].ToUpperInvariant();
                    if (verb == "DATA")
                    {
                        await writer.WriteLineAsync("354 go on");
                        var letter = new StringBuilder();
                        while (await reader.ReadLineAsync(stop.Token) is string part && part != ".")
                            letter.AppendLine(part);
                        Letters.Enqueue(letter.ToString());
                        if (BeforeAnswer is not null)
                            await BeforeAnswer();
                    }
                    if (verb != "QUIT" || SaysGoodbye)
                        await writer.WriteLineAsync(verb switch { "RCPT" => AnswerToRecipient, "QUIT" => "221 bye", _ => "250 OK" });
                }
            }
            catch (Exception error) when (error is IOException or OperationCanceledException)
            {
                // The other side went away.
            }
        }
    }

    public async ValueTask DisposeAsync()
    {
        await stop.CancelAsync();
        listener.Stop();
        await work;
        listener.Dispose();
        stop.Dispose();
    }
}
