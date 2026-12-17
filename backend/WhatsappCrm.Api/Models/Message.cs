namespace WhatsappCrm.Api.Models;

public class Message
{
    public long Id { get; set; }
    public int ContactId { get; set; }
    public Contact Contact { get; set; } = null!;
    public MessageDirection Direction { get; set; }
    public string Text { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
