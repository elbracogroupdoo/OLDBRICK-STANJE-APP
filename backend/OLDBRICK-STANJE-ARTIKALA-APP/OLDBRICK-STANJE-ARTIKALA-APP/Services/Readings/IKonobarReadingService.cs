using OLDBRICK_STANJE_ARTIKALA_APP.DTOs.Readings;

namespace OLDBRICK_STANJE_ARTIKALA_APP.Services.Readings
{
    /// <summary>Za taj dan, pivo i tocilicu ocitavanje je vec poslato (409).</summary>
    public class DuplicateReadingException : InvalidOperationException
    {
        public DuplicateReadingException(string message) : base(message) { }
    }

    public interface IKonobarReadingService
    {
        Task<long> CreateAsync(CreateReadingDto dto, long? userId, string? username);
        Task<List<ReadingListItemDto>> ListForDayAsync(DateOnly day);
        Task<byte[]?> GetImageAsync(long id);
        Task<ReadingListItemDto?> UpdateAsync(long id, UpdateReadingDto dto, string? adminUsername);
        Task<int> PurgeOldImagesAsync();
    }
}
