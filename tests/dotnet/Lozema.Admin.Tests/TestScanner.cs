using System.Buffers.Binary;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Lozema.Admin.Tests;

/// <summary>Speaks as ClamAV does, and finds a virus in every file that holds the word below. It runs as long as the tests.</summary>
internal static class TestScanner
{
    public const string Virus = "THIS-IS-THE-VIRUS-OF-THE-TEST", Broken = "THE-SCANNER-BREAKS-HERE";

    public static string Address { get; } = Start();

    private static string Start()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        _ = Task.Run(async () =>
        {
            while (true)
            {
                var client = await listener.AcceptTcpClientAsync();
                _ = Task.Run(() => AnswerAsync(client));
            }
        });
        return listener.LocalEndpoint.ToString()!;
    }

    private static async Task AnswerAsync(TcpClient client)
    {
        using (client)
        {
            var stream = client.GetStream();
            var command = new byte[10];
            await stream.ReadExactlyAsync(command);
            using var content = new MemoryStream();
            var length = new byte[4];
            while (true)
            {
                await stream.ReadExactlyAsync(length);
                var part = new byte[BinaryPrimitives.ReadInt32BigEndian(length)];
                if (part.Length == 0)
                    break;
                await stream.ReadExactlyAsync(part);
                content.Write(part);
            }
            var text = Encoding.Latin1.GetString(content.ToArray());
            var answer = Encoding.ASCII.GetString(command) != "zINSTREAM\0" || text.Contains(Broken, StringComparison.Ordinal) ? "INSTREAM size limit exceeded. ERROR\0"
                : text.Contains(Virus, StringComparison.Ordinal) ? "stream: Test.Virus FOUND\0" : "stream: OK\0";
            await stream.WriteAsync(Encoding.ASCII.GetBytes(answer));
        }
    }
}
